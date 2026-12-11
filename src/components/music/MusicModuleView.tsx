import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import {
  AudioLines,
  Bell,
  Bomb,
  Cloud,
  Dices,
  Disc3,
  Download,
  Eraser,
  ExternalLink,
  Flame,
  Folder,
  FolderPlus,
  Footprints,
  Heart,
  Layers,
  Link2,
  ListMusic,
  Mic,
  MousePointerClick,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  SkipBack,
  SkipForward,
  Skull,
  Sliders,
  Sparkles,
  Square,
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
  StudioProject,
} from '../../types/vault';
import { createStudioProject, encodePcmToWav } from '../../utils/craftLogic';
import {
  buildDawNotesFromSequencer,
  buildStreamingSearchUrl,
  clampBpm,
  clampSwing,
  cloneSequencerGrid,
  extractSpotifyEmbedUrl,
  extractYouTubeEmbedUrl,
  generateRandomRowPattern,
  getScaleNoteForStep,
  getSwingStepDelayMs,
  MUSICAL_SCALES,
  normalizePcmChannels,
  renderBeatPatternWav,
  renderProceduralSfxWav,
  SEQUENCER_RHYTHM_PRESETS,
  SFX_DATABASE_PORTALS,
  SFX_ICON_OPTIONS,
  SFX_ONLINE_CATALOG,
  type MusicalScaleId,
  type OnlineSfxCatalogItem,
  type OnlineSfxCategory,
  type RhythmPresetId,
  type SequencerRhythmPreset,
} from '../../utils/musicLogic';
import { deleteBlob, getBlob, saveBlob, triggerBlobDownload } from '../../store/blobDb';
import {
  downloadMusicAudioFromDrive,
  hasDriveConnection,
  uploadMusicAudioToDrive,
} from '../../services/driveService';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu, type ContextMenuEntry } from '../ContextMenu';
import { AccessibleTooltip } from '../ui';
import { useCustomization } from '../CustomizationProvider';
import { renderStudioTrackToWav, SoundCraftTab } from '../studio/SoundCraftTab';
import { DawConsolePanel, type DawTrackImportPayload } from './DawConsolePanel';

interface MusicModuleViewProps {
  data: MusicWorkspaceData;
  activeTool: MusicSubTool;
  connectedEmail?: string;
  onChangeTool: (tool: MusicSubTool) => void;
  onUpdateData: (updater: (prev: MusicWorkspaceData) => MusicWorkspaceData) => void;
  onNotify: (msg: string) => void;
  onMajorChange?: () => void;
}

const MUSIC_TABS: Array<{ id: MusicSubTool; label: string; desc: string; icon: typeof AudioLines }> = [
  { id: 'estudio', label: 'Estúdio', desc: 'Sequenciador, SoundCraft e DAW multipista.', icon: AudioLines },
  { id: 'banco_sfx', label: 'Banco de SFX Online', desc: 'Efeitos sintetizados prontos e portais CC0.', icon: Wand2 },
  { id: 'streaming', label: 'Spotify & YT Music', desc: 'Pesquise e incorpore faixas externas.', icon: Music2 },
  { id: 'albuns', label: 'Álbuns (Vinil)', desc: 'Discos de vinil, faixas locais e playlists.', icon: Disc3 },
  { id: 'sfx_pasta', label: 'Pastas de SFX', desc: 'Biblioteca de efeitos sonoros organizados por pasta.', icon: Folder },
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

function VinylTonearmSvg({ playing, size = 'sm' }: { playing: boolean; size?: 'sm' | 'lg' }) {
  const dims = size === 'lg' ? 'w-16 h-40' : 'w-11 h-28';
  return (
    <svg
      viewBox="0 0 60 156"
      aria-hidden="true"
      className={`${dims} pointer-events-none select-none overflow-visible drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]`}
    >
      {/* Gimbal mounting base (stationary) */}
      <circle cx="34" cy="24" r="14" fill="#1E2430" stroke="#475569" strokeWidth="1.5" />
      <circle cx="34" cy="24" r="9" fill="#0F141D" stroke="#64748B" strokeWidth="1.2" />

      {/* Rotating tonearm assembly */}
      <g
        style={{
          transformOrigin: '34px 24px',
          transform: playing ? 'rotate(22deg)' : 'rotate(0deg)',
          transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* Counterweight */}
        <rect x="29" y="4" width="10" height="12" rx="2.5" fill="#94A3B8" stroke="#CBD5E1" strokeWidth="0.8" />
        {/* Pivot cap */}
        <circle cx="34" cy="24" r="5" fill="#CBD5E1" stroke="#334155" strokeWidth="1.2" />
        {/* Metallic arm tube with gentle S-curve */}
        <path
          d="M 34 24 L 34 94 Q 34 108 24 120"
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M 34 24 L 34 94 Q 34 108 24 120"
          fill="none"
          stroke="#94A3B8"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {/* Headshell & cartridge */}
        <g transform="translate(21, 122) rotate(24)">
          <rect x="-5" y="-2" width="10" height="18" rx="2" fill="#18181B" stroke="#94A3B8" strokeWidth="1" />
          <rect x="-2.5" y="14" width="5" height="5" rx="1" fill="#EC4899" />
          {/* Stylus needle tip */}
          <line x1="0" y1="19" x2="0" y2="23" stroke="#F8FAFC" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

const SEQUENCER_ROW_META = [
  { id: 'kick', label: 'Bumbo', melodic: false },
  { id: 'snare', label: 'Caixa', melodic: false },
  { id: 'hihat', label: 'Chimbal', melodic: false },
  { id: 'melody1', label: 'Melodia', melodic: true },
  { id: 'melody2', label: 'Harmonia', melodic: true },
] as const;

export function MusicModuleView({
  data,
  activeTool,
  connectedEmail,
  onChangeTool,
  onUpdateData,
  onNotify,
  onMajorChange,
}: MusicModuleViewProps) {
  // Studio adapter project for SoundCraftTab
  const { openMenu } = useContextMenu();
  const [studioProj, setStudioProj] = useState<StudioProject>(() => {
    const p = createStudioProject('music_studio_tmp', 'Estúdio Musical', '1:1');
    return { ...p, activeTab: 'sound' };
  });
  const [studioSubMode, setStudioSubMode] = useState<'sequenciador' | 'soundcraft' | 'daw'>('sequenciador');
  const [activePresetId, setActivePresetId] = useState<RhythmPresetId | null>(null);
  const [pendingDawImport, setPendingDawImport] = useState<DawTrackImportPayload | null>(null);
  const [bpm, setBpm] = useState(112);
  const [bpmDraft, setBpmDraft] = useState('112');
  const [beatSwing, setBeatSwing] = useState(18); // 0..65%
  const [beatScale, setBeatScale] = useState<MusicalScaleId>('maior');
  const [rowVolumes, setRowVolumes] = useState<number[]>([0.95, 0.85, 0.72, 0.8, 0.75]);
  const [rowPans, setRowPans] = useState<number[]>([0, -0.05, 0.18, -0.22, 0.22]);
  const [beatPreviewPlaying, setBeatPreviewPlaying] = useState(false);
  const [beatPlayStep, setBeatPlayStep] = useState<number | null>(null);
  const beatStepTimerRef = useRef<number | null>(null);
  const seqCtxRef = useRef<AudioContext | null>(null);
  const seqNoiseBufRef = useRef<AudioBuffer | null>(null);
  const seqActiveSourcesRef = useRef<Set<AudioScheduledSourceNode>>(new Set());
  const seqPlayingRef = useRef(false);
  const [beatGrid, setBeatGrid] = useState<boolean[][]>(() => [
    [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
    [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
    [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
    [true, false, false, true, false, false, true, false, false, false, true, false, false, true, false, false],
    [false, false, false, false, false, false, false, false, true, false, false, false, false, false, true, false],
  ]);

  const beatGridRef = useRef(beatGrid);
  beatGridRef.current = beatGrid;
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const beatSwingRef = useRef(beatSwing);
  beatSwingRef.current = beatSwing;
  const beatScaleRef = useRef(beatScale);
  beatScaleRef.current = beatScale;
  const rowVolumesRef = useRef(rowVolumes);
  rowVolumesRef.current = rowVolumes;
  const rowPansRef = useRef(rowPans);
  rowPansRef.current = rowPans;

  useEffect(() => {
    setBpmDraft(String(bpm));
  }, [bpm]);

  // Save modals / targets
  const [targetAlbumId, setTargetAlbumId] = useState<string>(data.albums[0]?.id || '');
  const [saveTrackTitle, setSaveTrackTitle] = useState('Nova Composição');
  const [saveTrackArtist, setSaveTrackArtist] = useState('Artista do Espaço');

  // Banco SFX state
  const [sfxQuery, setSfxQuery] = useState('');
  const [sfxCat, setSfxCat] = useState<'Todos' | OnlineSfxCategory>('Todos');
  const [sfxFolderTarget, setSfxFolderTarget] = useState<string | null>(data.sfxFolders[0]?.id || null);
  const [sfxSaveIcon, setSfxSaveIcon] = useState<SfxIconId>('explosion');

  // Streaming (Spotify & YouTube Music)
  const [emailInput, setEmailInput] = useState(data.streamingEmail || connectedEmail || '');
  const [streamSearch, setStreamSearch] = useState('');
  const [streamProvider, setStreamProvider] = useState<'spotify' | 'youtube_music'>('spotify');
  const [streamLinkUrl, setStreamLinkUrl] = useState('');
  const [streamLinkTitle, setStreamLinkTitle] = useState('');
  const [streamLinkArtist, setStreamLinkArtist] = useState('');
  const [previewEmbedUrl, setPreviewEmbedUrl] = useState<string | null>(null);

  // Albums & Vinyl state
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>(data.albums[0]?.id || '');
  const [newAlbumOpen, setNewAlbumOpen] = useState(false);
  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [newAlbumArtist, setNewAlbumArtist] = useState('');
  const [newAlbumGenre, setNewAlbumGenre] = useState('Trilha Sonora');
  const [newAlbumVinylColor, setNewAlbumVinylColor] = useState(VINYL_COLORS[0]);
  const [newAlbumLabelColor, setNewAlbumLabelColor] = useState(LABEL_COLORS[0]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  // SFX folders & icon editor
  const [activeSfxFolderId, setActiveSfxFolderId] = useState<string | null | 'todas'>('todas');
  const [newSfxFolderName, setNewSfxFolderName] = useState('');
  const [editingIconSfxId, setEditingIconSfxId] = useState<string | null>(null);

  // Global Audio Player state
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(data.activePlayerTrackId || null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeAudioUrl, setActiveAudioUrl] = useState<string | null>(null);
  const [activeEmbedUrl, setActiveEmbedUrl] = useState<string | null>(null);
  const [progressSec, setProgressSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const playTimeoutRef = useRef<number | null>(null);
  const sfxPreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const sfxPreviewUrlRef = useRef<string | null>(null);
  const sfxUploadInputRef = useRef<HTMLInputElement | null>(null);
  const trackUploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!targetAlbumId && data.albums[0]) setTargetAlbumId(data.albums[0].id);
    if (!selectedAlbumId && data.albums[0]) setSelectedAlbumId(data.albums[0].id);
  }, [data.albums, targetAlbumId, selectedAlbumId]);

  useEffect(() => {
    return () => {
      if (activeAudioUrl) URL.revokeObjectURL(activeAudioUrl);
    };
  }, [activeAudioUrl]);

  const stopSeqSources = useCallback(() => {
    for (const src of seqActiveSourcesRef.current) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // ignore already stopped
      }
    }
    seqActiveSourcesRef.current.clear();
  }, []);

  const stopPreviewAudio = useCallback(() => {
    seqPlayingRef.current = false;
    if (beatStepTimerRef.current !== null) {
      window.clearTimeout(beatStepTimerRef.current);
      beatStepTimerRef.current = null;
    }
    stopSeqSources();
    setBeatPreviewPlaying(false);
    setBeatPlayStep(null);
    if (sfxPreviewAudioRef.current) {
      sfxPreviewAudioRef.current.onended = null;
      sfxPreviewAudioRef.current.pause();
      sfxPreviewAudioRef.current = null;
    }
    if (sfxPreviewUrlRef.current) {
      URL.revokeObjectURL(sfxPreviewUrlRef.current);
      sfxPreviewUrlRef.current = null;
    }
  }, [stopSeqSources]);

  // Strict cleanup on unmount: stop all timers, Web Audio contexts, preview audio, and <audio> player
  useEffect(() => {
    return () => {
      stopPreviewAudio();
      if (playTimeoutRef.current !== null) {
        window.clearTimeout(playTimeoutRef.current);
        playTimeoutRef.current = null;
      }
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.removeAttribute('src');
        audioElRef.current.load();
      }
      if (seqCtxRef.current) {
        void seqCtxRef.current.close().catch(() => {});
        seqCtxRef.current = null;
        seqNoiseBufRef.current = null;
      }
    };
  }, [stopPreviewAudio]);

  useEffect(() => {
    if (activeTool !== 'estudio' || studioSubMode !== 'sequenciador') {
      stopPreviewAudio();
      if (seqCtxRef.current && seqCtxRef.current.state === 'running') {
        void seqCtxRef.current.suspend().catch(() => {});
      }
    }
  }, [activeTool, studioSubMode, stopPreviewAudio]);

  const ensureSeqCtx = useCallback(() => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!seqCtxRef.current) {
      seqCtxRef.current = new AudioCtx();
    }
    if (seqCtxRef.current.state === 'suspended') {
      void seqCtxRef.current.resume().catch(() => {});
    }
    if (!seqNoiseBufRef.current) {
      const sr = seqCtxRef.current.sampleRate;
      const len = Math.floor(sr * 0.25);
      const buf = seqCtxRef.current.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      let seed = 424242;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        ch[i] = (seed / 0xffffffff) * 2 - 1;
      }
      seqNoiseBufRef.current = buf;
    }
    return seqCtxRef.current;
  }, []);

  const triggerSequencerStepWebAudio = useCallback(
    (step: number) => {
      const ctx = ensureSeqCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const grid = beatGridRef.current;
      const vols = rowVolumesRef.current;
      const pans = rowPansRef.current;
      const scale = beatScaleRef.current;

      const connectOutput = (node: AudioNode, rowIndex: number) => {
        const panVal = Math.max(-1, Math.min(1, pans[rowIndex] ?? 0));
        if (typeof ctx.createStereoPanner === 'function') {
          const panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(panVal, now);
          node.connect(panner);
          panner.connect(ctx.destination);
          return panner;
        }
        node.connect(ctx.destination);
        return null;
      };

      const trackSource = (src: AudioScheduledSourceNode, cleanupNodes: Array<AudioNode | null>) => {
        seqActiveSourcesRef.current.add(src);
        src.onended = () => {
          seqActiveSourcesRef.current.delete(src);
          for (const n of cleanupNodes) {
            if (!n) continue;
            try {
              n.disconnect();
            } catch {
              // ignore
            }
          }
        };
      };

      for (let r = 0; r < grid.length; r++) {
        if (!grid[r]?.[step]) continue;
        const vol = Math.max(0, Math.min(1.5, vols[r] ?? 1));
        if (vol <= 0.001) continue;

        if (r === 0) {
          // Punchy 808-style kick
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(155, now);
          osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
          gain.gain.setValueAtTime(0.65 * vol, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          osc.connect(gain);
          const pan = connectOutput(gain, r);
          trackSource(osc, [osc, gain, pan]);
          osc.start(now);
          osc.stop(now + 0.25);
        } else if (r === 1) {
          // Snare: tonal body + filtered noise snap
          const bodyOsc = ctx.createOscillator();
          const bodyGain = ctx.createGain();
          bodyOsc.type = 'triangle';
          bodyOsc.frequency.setValueAtTime(185, now);
          bodyGain.gain.setValueAtTime(0.28 * vol, now);
          bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          bodyOsc.connect(bodyGain);
          const panBody = connectOutput(bodyGain, r);
          trackSource(bodyOsc, [bodyOsc, bodyGain, panBody]);
          bodyOsc.start(now);
          bodyOsc.stop(now + 0.15);

          if (seqNoiseBufRef.current) {
            const noise = ctx.createBufferSource();
            noise.buffer = seqNoiseBufRef.current;
            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(1100, now);
            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(0.32 * vol, now);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            noise.connect(hp).connect(nGain);
            const panNoise = connectOutput(nGain, r);
            trackSource(noise, [noise, hp, nGain, panNoise]);
            noise.start(now);
            noise.stop(now + 0.19);
          }
        } else if (r === 2) {
          // Crisp high-passed hi-hat
          if (seqNoiseBufRef.current) {
            const noise = ctx.createBufferSource();
            noise.buffer = seqNoiseBufRef.current;
            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(6400, now);
            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(0.28 * vol, now);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
            noise.connect(hp).connect(nGain);
            const panHat = connectOutput(nGain, r);
            trackSource(noise, [noise, hp, nGain, panHat]);
            noise.start(now);
            noise.stop(now + 0.075);
          }
        } else {
          // Melodic rows mapped strictly to selected Musical Scale
          const { freq } = getScaleNoteForStep(scale, r === 3 ? 0 : 1, step);
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = scale === 'lofi' ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(scale === 'lofi' ? 1600 : 4200, now);
          const dur = scale === 'lofi' ? 0.34 : 0.24;
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.24 * vol, now + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
          osc.connect(filter).connect(gain);
          const panMel = connectOutput(gain, r);
          trackSource(osc, [osc, filter, gain, panMel]);
          osc.start(now);
          osc.stop(now + dur + 0.02);
        }
      }
    },
    [ensureSeqCtx]
  );

  const playBlobOnce = useCallback(
    (blob: Blob, onEnded?: () => void) => {
      stopPreviewAudio();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      sfxPreviewAudioRef.current = audio;
      sfxPreviewUrlRef.current = url;
      const cleanup = () => {
        if (sfxPreviewUrlRef.current === url) {
          URL.revokeObjectURL(url);
          sfxPreviewUrlRef.current = null;
        }
        if (sfxPreviewAudioRef.current === audio) {
          sfxPreviewAudioRef.current = null;
        }
        onEnded?.();
      };
      audio.onended = cleanup;
      void audio.play().catch(cleanup);
    },
    [stopPreviewAudio]
  );

  const playTrack = useCallback(
    async (track: MusicTrack) => {
      if (playTimeoutRef.current !== null) {
        window.clearTimeout(playTimeoutRef.current);
        playTimeoutRef.current = null;
      }
      if (activeAudioUrl) {
        URL.revokeObjectURL(activeAudioUrl);
        setActiveAudioUrl(null);
      }
      setPlayingTrackId(track.id);
      onUpdateData((prev) => ({ ...prev, activePlayerTrackId: track.id }));

      if (track.blobId || track.driveFileId) {
        let blob = track.blobId ? await getBlob(track.blobId) : null;
        if (!blob && track.driveFileId && hasDriveConnection()) {
          blob = await downloadMusicAudioFromDrive({
            driveFileId: track.driveFileId,
            blobId: track.blobId || `trk_${track.id}`,
            fileName: `${track.title}.mp3`,
          });
        }
        if (!blob) {
          onNotify('Áudio local da faixa não encontrado neste navegador.');
          setIsPlaying(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        setActiveEmbedUrl(null);
        setActiveAudioUrl(url);
        setIsPlaying(true);
        playTimeoutRef.current = window.setTimeout(() => {
          playTimeoutRef.current = null;
          void audioElRef.current?.play().catch(() => {});
        }, 30);
        return;
      }

      if (track.externalUrl) {
        const embed =
          extractSpotifyEmbedUrl(track.externalUrl) || extractYouTubeEmbedUrl(track.externalUrl);
        if (embed) {
          setActiveEmbedUrl(embed);
          setIsPlaying(true);
          return;
        }
      }
      onNotify('Faixa sem arquivo de áudio vinculado.');
    },
    [activeAudioUrl, onNotify, onUpdateData]
  );

  const togglePlayPause = () => {
    const el = audioElRef.current;
    if (!el || !activeAudioUrl) {
      if (data.tracks[0]) void playTrack(data.tracks[0]);
      return;
    }
    if (el.paused) {
      void el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const stepQueue = (dir: 1 | -1) => {
    if (data.tracks.length === 0) return;
    const idx = data.tracks.findIndex((t) => t.id === playingTrackId);
    const nextIdx = idx === -1 ? 0 : (idx + dir + data.tracks.length) % data.tracks.length;
    void playTrack(data.tracks[nextIdx]);
  };

  // --- Estúdio & Sequenciador (Live Web Audio with Swing, Scale, Volume & Pan) ---
  const handlePreviewBeat = () => {
    if (beatPreviewPlaying) {
      stopPreviewAudio();
      return;
    }
    stopPreviewAudio();
    seqPlayingRef.current = true;
    setBeatPreviewPlaying(true);

    const scheduleStep = (step: number) => {
      if (!seqPlayingRef.current) return;
      setBeatPlayStep(step);
      triggerSequencerStepWebAudio(step);
      const delayMs = getSwingStepDelayMs(step, bpmRef.current, beatSwingRef.current);
      beatStepTimerRef.current = window.setTimeout(() => {
        scheduleStep((step + 1) % 16);
      }, delayMs);
    };

    scheduleStep(0);
  };

  const handleExportBeatWav = () => {
    const safeBpm = clampBpm(bpm, 112);
    const safeSwing = clampSwing(beatSwing);
    const { blob } = renderBeatPatternWav(beatGrid, safeBpm, 22050, {
      swing: safeSwing,
      scale: beatScale,
      trackVolumes: rowVolumes,
      trackPans: rowPans,
    });
    triggerBlobDownload(`odira-sequenciador-${safeBpm}bpm-${beatScale}.wav`, blob);
    onNotify(`Batida exportada em WAV (${safeBpm} BPM · Swing ${safeSwing}%).`);
  };

  const handleApplyRhythmPreset = (preset: SequencerRhythmPreset) => {
    setBeatGrid(cloneSequencerGrid(preset.grid));
    setBpm(preset.bpm);
    setBeatSwing(preset.swing);
    setBeatScale(preset.scale);
    setRowVolumes([...preset.volumes]);
    setRowPans([...preset.pans]);
    setActivePresetId(preset.id);
    onNotify(`Preset "${preset.label}" aplicado (${preset.bpm} BPM · Swing ${preset.swing}%).`);
  };

  const handleClearSequencerRow = (rowIndex: number) => {
    setBeatGrid((prev) =>
      prev.map((row, idx) => (idx === rowIndex ? row.map(() => false) : row))
    );
    setActivePresetId(null);
    const label = SEQUENCER_ROW_META[rowIndex]?.label || `Canal ${rowIndex + 1}`;
    onNotify(`Canal "${label}" limpo.`);
  };

  const handleRandomizeSequencerRow = (rowIndex: number) => {
    setBeatGrid((prev) =>
      prev.map((row, idx) => (idx === rowIndex ? generateRandomRowPattern(rowIndex, row.length) : row))
    );
    setActivePresetId(null);
    const label = SEQUENCER_ROW_META[rowIndex]?.label || `Canal ${rowIndex + 1}`;
    onNotify(`Ritmo aleatório gerado para "${label}".`);
  };

  const handleClearAllSequencer = () => {
    setBeatGrid((prev) => prev.map((row) => row.map(() => false)));
    setActivePresetId(null);
    onNotify('Matriz do sequenciador limpa.');
  };

  const handleLoadBeatIntoStudio = async () => {
    stopPreviewAudio();
    const safeBpm = clampBpm(bpm, 112);
    const safeSwing = clampSwing(beatSwing);
    const { blob, duration } = renderBeatPatternWav(beatGrid, safeBpm, 22050, {
      swing: safeSwing,
      scale: beatScale,
      trackVolumes: rowVolumes,
      trackPans: rowPans,
    });
    const blobId = generateId('audb');
    const trackName = `Batida ${safeBpm} BPM (${MUSICAL_SCALES.find((s) => s.id === beatScale)?.label || 'Maior'})`;
    await saveBlob(blobId, blob, { name: 'beat_sintetizado.wav', type: 'audio/wav' });
    setStudioProj((prev) => ({
      ...prev,
      audioTrack: {
        id: generateId('aud'),
        name: trackName,
        blobId,
        duration,
        trimStart: 0,
        trimEnd: duration,
        gain: 1,
        fadeIn: 0,
        fadeOut: 0.05,
        speed: 1,
        eqLow: 0,
        eqMid: 0,
        eqHigh: 0,
        loop: false,
      },
    }));
    setSaveTrackTitle(trackName);
    setStudioSubMode('soundcraft');
    onNotify('Batida enviada para o editor de onda do SoundCraft.');
  };

  const handleSendBeatToDaw = () => {
    stopPreviewAudio();
    const safeBpm = clampBpm(bpm, 112);
    const presetMeta = activePresetId
      ? SEQUENCER_RHYTHM_PRESETS.find((p) => p.id === activePresetId)
      : null;
    const notes = buildDawNotesFromSequencer(beatGrid, beatScale);
    const label = presetMeta
      ? `Seq: ${presetMeta.label} (${safeBpm} BPM)`
      : `Sequenciador ${safeBpm} BPM`;
    setPendingDawImport({
      id: generateId('dawimp'),
      name: label,
      kind: 'midi',
      patch: beatScale === 'lofi' ? 'piano' : 'lead',
      color: '#EC4899',
      notes,
      bpm: safeBpm,
    });
    setStudioSubMode('daw');
    onNotify(`Padrão "${label}" enviado para a DAW Multipista (${notes.length} notas).`);
  };

  const handleSendSoundCraftToDaw = () => {
    const track = studioProj.audioTrack;
    if (!track?.blobId) {
      onNotify('Importe, grave ou carregue um áudio no SoundCraft antes de enviar para a DAW.');
      return;
    }
    const name = saveTrackTitle.trim() || track.name || 'Áudio SoundCraft';
    setPendingDawImport({
      id: generateId('dawimp'),
      name: `SC: ${name}`,
      kind: 'audio',
      patch: 'pad',
      color: '#06B6D4',
      bpm: clampBpm(bpm, 112),
    });
    setStudioSubMode('daw');
    onNotify(`"${name}" enviada para a DAW Multipista.`);
  };

  const normalizeAudioBlob = useCallback(
    async (
      blobId: string,
      fileName: string
    ): Promise<{ newBlobId: string; duration: number; gainApplied: number } | null> => {
      const srcBlob = await getBlob(blobId);
      if (!srcBlob) return null;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const decodeCtx = new AudioCtx();
      try {
        const arr = await srcBlob.arrayBuffer();
        const decoded = await decodeCtx.decodeAudioData(arr.slice(0));
        const channels: Float32Array[] = [];
        for (let c = 0; c < decoded.numberOfChannels; c++) {
          channels.push(decoded.getChannelData(c));
        }
        const { channels: normChannels, gainApplied } = normalizePcmChannels(channels, 0.94);
        const wavBuf = encodePcmToWav(normChannels, decoded.sampleRate);
        const newBlob = new Blob([wavBuf], { type: 'audio/wav' });
        const newBlobId = generateId('audn');
        await saveBlob(newBlobId, newBlob, { name: `${fileName}.wav`, type: 'audio/wav' });
        return {
          newBlobId,
          duration: Number(decoded.duration.toFixed(2)),
          gainApplied,
        };
      } catch {
        return null;
      } finally {
        void decodeCtx.close().catch(() => {});
      }
    },
    []
  );

  const handleNormalizeSoundCraftAudio = async () => {
    const track = studioProj.audioTrack;
    if (!track?.blobId) {
      onNotify('Carregue ou grave um áudio no SoundCraft antes de normalizar.');
      return;
    }
    const result = await normalizeAudioBlob(track.blobId, saveTrackTitle.trim() || track.name || 'normalizado');
    if (!result) {
      onNotify('Não foi possível normalizar este áudio.');
      return;
    }
    setStudioProj((prev) =>
      prev.audioTrack
        ? {
            ...prev,
            audioTrack: {
              ...prev.audioTrack,
              blobId: result.newBlobId,
              duration: result.duration,
              trimStart: Math.min(prev.audioTrack.trimStart, Math.max(0, result.duration - 0.05)),
              trimEnd: Math.min(prev.audioTrack.trimEnd || result.duration, result.duration),
              gain: 1,
            },
          }
        : prev
    );
    onNotify(`Áudio normalizado com sucesso (ganho ${result.gainApplied.toFixed(2)}x).`);
  };

  const handleOpenTrackInSoundCraft = async (trk: MusicTrack) => {
    if (!trk.blobId) {
      onNotify('Apenas faixas com áudio local podem ser abertas no editor SoundCraft.');
      return;
    }
    const blob = await getBlob(trk.blobId);
    if (!blob) {
      onNotify('Áudio local da faixa não encontrado neste navegador.');
      return;
    }
    const dur = Math.max(0.5, trk.duration || 30);
    setStudioProj((prev) => ({
      ...prev,
      audioTrack: {
        id: generateId('aud'),
        name: trk.title,
        blobId: trk.blobId!,
        duration: dur,
        trimStart: 0,
        trimEnd: dur,
        gain: 1,
        fadeIn: 0,
        fadeOut: 0.05,
        speed: 1,
        eqLow: 0,
        eqMid: 0,
        eqHigh: 0,
        loop: false,
      },
    }));
    setSaveTrackTitle(trk.title);
    setSaveTrackArtist(trk.artist);
    onChangeTool('estudio');
    setStudioSubMode('soundcraft');
    onNotify(`"${trk.title}" aberta no SoundCraft.`);
  };

  const handleSendTrackToDaw = (trk: MusicTrack) => {
    setPendingDawImport({
      id: generateId('dawimp'),
      name: trk.title,
      kind: 'audio',
      patch: 'pad',
      color: '#A855F7',
      bpm: trk.bpm || clampBpm(bpm, 112),
    });
    onChangeTool('estudio');
    setStudioSubMode('daw');
    onNotify(`Faixa "${trk.title}" enviada para a DAW Multipista.`);
  };

  const handleNormalizeMusicTrack = async (trk: MusicTrack) => {
    if (!trk.blobId) {
      onNotify('Apenas faixas locais podem ser normalizadas.');
      return;
    }
    const result = await normalizeAudioBlob(trk.blobId, trk.title);
    if (!result) {
      onNotify('Não foi possível normalizar a faixa.');
      return;
    }
    const oldBlobId = trk.blobId;
    onUpdateData((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) =>
        t.id === trk.id ? { ...t, blobId: result.newBlobId, duration: result.duration } : t
      ),
    }));
    if (oldBlobId !== result.newBlobId) {
      void deleteBlob(oldBlobId);
    }
    onMajorChange?.();
    onNotify(`Faixa "${trk.title}" normalizada (${result.gainApplied.toFixed(2)}x).`);
  };

  const handleSaveTrackToTargetAlbum = async (trk: MusicTrack) => {
    const albumId = targetAlbumId || data.albums[0]?.id;
    if (!albumId) {
      onNotify('Crie um álbum de vinil primeiro.');
      return;
    }
    let copiedBlobId: string | undefined;
    if (trk.blobId) {
      const raw = await getBlob(trk.blobId);
      if (raw) {
        copiedBlobId = generateId('trk');
        await saveBlob(copiedBlobId, raw, { name: `${trk.title}.wav`, type: raw.type || 'audio/wav' });
      }
    }
    const copy: MusicTrack = {
      ...trk,
      id: generateId('trk'),
      albumId,
      blobId: copiedBlobId,
      addedAt: new Date().toISOString(),
    };
    const albTitle = data.albums.find((a) => a.id === albumId)?.title || 'Álbum Vinil';
    onUpdateData((prev) => ({
      ...prev,
      tracks: [copy, ...prev.tracks],
      albums: prev.albums.map((a) =>
        a.id === albumId ? { ...a, trackIds: [copy.id, ...a.trackIds] } : a
      ),
    }));
    onMajorChange?.();
    onNotify(`"${trk.title}" salva no disco "${albTitle}".`);
  };

  const handleSaveTrackAsSfx = async (trk: MusicTrack) => {
    if (!trk.blobId) {
      onNotify('Apenas faixas locais podem ser salvas como SFX.');
      return;
    }
    const raw = await getBlob(trk.blobId);
    if (!raw) {
      onNotify('Áudio local da faixa não encontrado.');
      return;
    }
    const savedBlobId = generateId('sfx');
    await saveBlob(savedBlobId, raw, { name: `${trk.title}.wav`, type: raw.type || 'audio/wav' });
    const iconMeta = SFX_ICON_OPTIONS.find((o) => o.id === sfxSaveIcon) || SFX_ICON_OPTIONS[0];
    const item: SfxAudioItem = {
      id: generateId('sfx'),
      name: trk.title,
      folderId: sfxFolderTarget,
      iconId: iconMeta.id,
      color: iconMeta.color,
      blobId: savedBlobId,
      duration: Math.max(0.2, trk.duration || 2),
      source: 'estudio',
      category: 'Faixa',
      createdAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({ ...prev, sfxItems: [item, ...prev.sfxItems] }));
    onMajorChange?.();
    onNotify(`"${trk.title}" salva em Pastas de SFX.`);
  };

  const openSequencerRowContextMenu = (e: ReactMouseEvent, rIdx: number) => {
    const meta = SEQUENCER_ROW_META[rIdx];
    if (!meta) return;
    const entries: ContextMenuEntry[] = [
      {
        id: `seq-clear-${rIdx}`,
        label: 'Limpar Canal',
        icon: <Eraser className="w-3.5 h-3.5" />,
        onSelect: () => handleClearSequencerRow(rIdx),
      },
      {
        id: `seq-rand-${rIdx}`,
        label: 'Gerar Ritmo Aleatório',
        icon: <Dices className="w-3.5 h-3.5" />,
        onSelect: () => handleRandomizeSequencerRow(rIdx),
      },
      { type: 'divider', id: `seq-div-${rIdx}` },
      {
        id: `seq-export-${rIdx}`,
        label: 'Exportar WAV',
        icon: <Download className="w-3.5 h-3.5" />,
        onSelect: handleExportBeatWav,
      },
      {
        id: `seq-soundcraft-${rIdx}`,
        label: 'Enviar para SoundCraft',
        icon: <Waves className="w-3.5 h-3.5" />,
        onSelect: () => void handleLoadBeatIntoStudio(),
      },
      {
        id: `seq-daw-${rIdx}`,
        label: 'Enviar para DAW',
        icon: <Layers className="w-3.5 h-3.5" />,
        onSelect: handleSendBeatToDaw,
      },
    ];
    openMenu(e, entries, `Canal · ${meta.label}`);
  };

  const openSoundCraftContextMenu = (e: ReactMouseEvent) => {
    const hasAudio = Boolean(studioProj.audioTrack?.blobId);
    const entries: ContextMenuEntry[] = [
      {
        id: 'sc-send-daw',
        label: 'Enviar Faixa para DAW',
        icon: <Layers className="w-3.5 h-3.5" />,
        disabled: !hasAudio,
        onSelect: handleSendSoundCraftToDaw,
      },
      {
        id: 'sc-normalize',
        label: 'Normalizar Áudio',
        icon: <Sliders className="w-3.5 h-3.5" />,
        disabled: !hasAudio,
        onSelect: () => void handleNormalizeSoundCraftAudio(),
      },
      { type: 'divider', id: 'sc-div-save' },
      {
        id: 'sc-save-vinyl',
        label: 'Salvar em Álbum Vinil',
        icon: <Disc3 className="w-3.5 h-3.5" />,
        disabled: !hasAudio,
        onSelect: () => void handleSaveStudioToAlbum(),
      },
      {
        id: 'sc-save-sfx',
        label: 'Salvar como SFX',
        icon: <Folder className="w-3.5 h-3.5" />,
        disabled: !hasAudio,
        onSelect: () => void handleSaveStudioAsSfx(),
      },
    ];
    openMenu(e, entries, studioProj.audioTrack?.name || 'SoundCraft');
  };

  const openTrackContextMenu = (e: ReactMouseEvent, trk: MusicTrack) => {
    const hasLocal = Boolean(trk.blobId);
    const entries: ContextMenuEntry[] = [
      {
        id: `trk-play-${trk.id}`,
        label: playingTrackId === trk.id && isPlaying ? 'Pausar Faixa' : 'Tocar Faixa',
        icon: playingTrackId === trk.id && isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />,
        onSelect: () => {
          if (playingTrackId === trk.id && isPlaying) {
            togglePlayPause();
          } else {
            void playTrack(trk);
          }
        },
      },
      {
        id: `trk-sc-${trk.id}`,
        label: 'Abrir no SoundCraft',
        icon: <Waves className="w-3.5 h-3.5" />,
        disabled: !hasLocal,
        onSelect: () => void handleOpenTrackInSoundCraft(trk),
      },
      {
        id: `trk-daw-${trk.id}`,
        label: 'Enviar Faixa para DAW',
        icon: <Layers className="w-3.5 h-3.5" />,
        onSelect: () => handleSendTrackToDaw(trk),
      },
      {
        id: `trk-norm-${trk.id}`,
        label: 'Normalizar Áudio',
        icon: <Sliders className="w-3.5 h-3.5" />,
        disabled: !hasLocal,
        onSelect: () => void handleNormalizeMusicTrack(trk),
      },
      { type: 'divider', id: `trk-div1-${trk.id}` },
      {
        id: `trk-vinyl-${trk.id}`,
        label: 'Salvar em Álbum Vinil',
        icon: <Disc3 className="w-3.5 h-3.5" />,
        onSelect: () => void handleSaveTrackToTargetAlbum(trk),
      },
      {
        id: `trk-sfx-${trk.id}`,
        label: 'Salvar como SFX',
        icon: <Folder className="w-3.5 h-3.5" />,
        disabled: !hasLocal,
        onSelect: () => void handleSaveTrackAsSfx(trk),
      },
      { type: 'divider', id: `trk-div2-${trk.id}` },
      {
        id: `trk-del-${trk.id}`,
        label: 'Remover Faixa',
        icon: <Trash2 className="w-3.5 h-3.5" />,
        danger: true,
        onSelect: () => {
          if (trk.blobId) void deleteBlob(trk.blobId);
          onUpdateData((prev) => ({
            ...prev,
            tracks: prev.tracks.filter((t) => t.id !== trk.id),
            albums: prev.albums.map((a) => ({
              ...a,
              trackIds: a.trackIds.filter((id) => id !== trk.id),
            })),
            playlists: prev.playlists.map((p) => ({
              ...p,
              trackIds: p.trackIds.filter((id) => id !== trk.id),
            })),
          }));
          onNotify(`Faixa "${trk.title}" removida.`);
        },
      },
    ];
    openMenu(e, entries, trk.title);
  };

  const openAlbumContextMenu = (e: ReactMouseEvent, alb: MusicAlbum) => {
    const albumTracks = data.tracks.filter((t) => t.albumId === alb.id);
    const entries: ContextMenuEntry[] = [
      {
        id: `alb-play-${alb.id}`,
        label: 'Tocar Álbum Vinil',
        icon: <Play className="w-3.5 h-3.5" />,
        disabled: albumTracks.length === 0,
        onSelect: () => {
          setSelectedPlaylistId(null);
          setSelectedAlbumId(alb.id);
          if (albumTracks[0]) void playTrack(albumTracks[0]);
        },
      },
      {
        id: `alb-target-${alb.id}`,
        label: 'Usar como Destino no Estúdio',
        icon: <Disc3 className="w-3.5 h-3.5" />,
        onSelect: () => {
          setTargetAlbumId(alb.id);
          onNotify(`"${alb.title}" definido como álbum de destino no Estúdio.`);
        },
      },
      {
        id: `alb-daw-${alb.id}`,
        label: 'Enviar Faixa para DAW',
        icon: <Layers className="w-3.5 h-3.5" />,
        disabled: albumTracks.length === 0,
        onSelect: () => {
          if (albumTracks[0]) handleSendTrackToDaw(albumTracks[0]);
        },
      },
    ];
    openMenu(e, entries, alb.title);
  };

  const handleSaveStudioToAlbum = async () => {
    const track = studioProj.audioTrack;
    if (!track?.blobId) {
      onNotify('Grave, importe ou carregue uma batida no Estúdio antes de salvar.');
      return;
    }
    const albumId = targetAlbumId || data.albums[0]?.id;
    if (!albumId) {
      onNotify('Crie um álbum de vinil antes de salvar a música.');
      return;
    }
    const title = saveTrackTitle.trim() || track.name || 'Nova Faixa';
    const rendered = await renderStudioTrackToWav(track.blobId, track).catch(() => null);
    const savedBlobId = generateId('trk');
    if (rendered) {
      await saveBlob(savedBlobId, rendered.blob, { name: `${title}.wav`, type: 'audio/wav' });
    } else {
      const raw = await getBlob(track.blobId);
      if (!raw) {
        onNotify('Não foi possível ler o áudio do Estúdio.');
        return;
      }
      await saveBlob(savedBlobId, raw, { name: `${title}.wav`, type: raw.type || 'audio/wav' });
    }
    const newTrack: MusicTrack = {
      id: generateId('trk'),
      albumId,
      title,
      artist: saveTrackArtist.trim() || 'Artista do Espaço',
      duration: rendered?.duration ?? Math.max(0.5, track.trimEnd - track.trimStart),
      blobId: savedBlobId,
      bpm: clampBpm(bpm, 112),
      source: 'estudio',
      addedAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({
      ...prev,
      tracks: [newTrack, ...prev.tracks],
      albums: prev.albums.map((a) =>
        a.id === albumId ? { ...a, trackIds: [newTrack.id, ...a.trackIds] } : a
      ),
    }));
    onMajorChange?.();
    onNotify(`Faixa "${newTrack.title}" salva no disco de vinil.`);
  };

  const handleSaveStudioAsSfx = async () => {
    const track = studioProj.audioTrack;
    if (!track?.blobId) {
      onNotify('Carregue ou grave um áudio no Estúdio primeiro.');
      return;
    }
    const iconMeta = SFX_ICON_OPTIONS.find((o) => o.id === sfxSaveIcon) || SFX_ICON_OPTIONS[0];
    const name = saveTrackTitle.trim() || track.name || 'Efeito Editado';
    const rendered = await renderStudioTrackToWav(track.blobId, track).catch(() => null);
    const savedBlobId = generateId('sfx');
    if (rendered) {
      await saveBlob(savedBlobId, rendered.blob, { name: `${name}.wav`, type: 'audio/wav' });
    } else {
      const raw = await getBlob(track.blobId);
      if (!raw) {
        onNotify('Não foi possível ler o áudio do Estúdio.');
        return;
      }
      await saveBlob(savedBlobId, raw, { name: `${name}.wav`, type: raw.type || 'audio/wav' });
    }
    const item: SfxAudioItem = {
      id: generateId('sfx'),
      name,
      folderId: sfxFolderTarget,
      iconId: iconMeta.id,
      color: iconMeta.color,
      blobId: savedBlobId,
      duration: rendered?.duration ?? Math.max(0.2, track.trimEnd - track.trimStart),
      source: 'estudio',
      category: 'Estúdio',
      createdAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({
      ...prev,
      sfxItems: [item, ...prev.sfxItems],
    }));
    onMajorChange?.();
    onNotify(`Áudio "${item.name}" salvo em Pastas de SFX.`);
  };

  // --- Banco de SFX Online ---
  const filteredCatalog = useMemo(() => {
    const q = sfxQuery.trim().toLowerCase();
    return SFX_ONLINE_CATALOG.filter((item) => {
      if (sfxCat !== 'Todos' && item.category !== sfxCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [sfxQuery, sfxCat]);

  const handlePreviewCatalogSfx = (item: OnlineSfxCatalogItem) => {
    const { blob } = renderProceduralSfxWav(item.synthKind, item.durationSec);
    playBlobOnce(blob);
  };

  const handleDownloadCatalogSfx = (item: OnlineSfxCatalogItem) => {
    const { blob } = renderProceduralSfxWav(item.synthKind, item.durationSec);
    triggerBlobDownload(`${item.name.toLowerCase().replace(/\s+/g, '_')}.wav`, blob);
    onNotify(`WAV "${item.name}" baixado.`);
  };

  const handleEditCatalogSfxInStudio = async (item: OnlineSfxCatalogItem) => {
    const { blob, duration } = renderProceduralSfxWav(item.synthKind, item.durationSec);
    const blobId = generateId('audb');
    await saveBlob(blobId, blob, { name: `${item.name}.wav`, type: 'audio/wav' });
    setStudioProj((prev) => ({
      ...prev,
      audioTrack: {
        id: generateId('aud'),
        name: item.name,
        blobId,
        duration,
        trimStart: 0,
        trimEnd: duration,
        gain: 1,
        fadeIn: 0,
        fadeOut: 0.05,
        speed: 1,
        eqLow: 0,
        eqMid: 0,
        eqHigh: 0,
        loop: false,
      },
    }));
    setSaveTrackTitle(item.name);
    onChangeTool('estudio');
    setStudioSubMode('soundcraft');
    onNotify(`"${item.name}" aberto no SoundCraft para edição.`);
  };

  const handleSaveCatalogSfxToFolder = async (item: OnlineSfxCatalogItem) => {
    const { blob, duration, waveformBars } = renderProceduralSfxWav(item.synthKind, item.durationSec);
    const blobId = generateId('sfx');
    await saveBlob(blobId, blob, { name: `${item.name}.wav`, type: 'audio/wav' });
    const created: SfxAudioItem = {
      id: generateId('sfx'),
      name: item.name,
      folderId: sfxFolderTarget,
      iconId: item.iconId,
      color: item.color,
      blobId,
      duration,
      source: 'banco_online',
      category: item.category,
      waveformBars,
      createdAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({
      ...prev,
      sfxItems: [created, ...prev.sfxItems],
    }));
    onMajorChange?.();
    onNotify(`"${item.name}" salvo em Pastas de SFX.`);
  };

  // --- Streaming Spotify & YT Music ---
  const handleSaveStreamingEmail = () => {
    onUpdateData((prev) => ({ ...prev, streamingEmail: emailInput.trim() }));
    onNotify(
      emailInput.trim()
        ? `Conta conectada para busca: ${emailInput.trim()}`
        : 'E-mail de streaming limpo.'
    );
  };

  const handlePreviewStreamLink = () => {
    const embed =
      extractSpotifyEmbedUrl(streamLinkUrl) || extractYouTubeEmbedUrl(streamLinkUrl);
    if (!embed) {
      onNotify('Cole um link válido de faixa/álbum do Spotify ou YouTube/YT Music.');
      return;
    }
    setPreviewEmbedUrl(embed);
  };

  const handleAddStreamTrackToAlbum = () => {
    const url = streamLinkUrl.trim();
    if (!url) {
      onNotify('Informe o link do Spotify ou YouTube Music.');
      return;
    }
    const albumId = targetAlbumId || data.albums[0]?.id;
    if (!albumId) return;
    const isSpotify = url.toLowerCase().includes('spotify');
    const trk: MusicTrack = {
      id: generateId('trk'),
      albumId,
      title: streamLinkTitle.trim() || (isSpotify ? 'Faixa do Spotify' : 'Faixa do YT Music'),
      artist: streamLinkArtist.trim() || 'Streaming Conectado',
      duration: 180,
      source: isSpotify ? 'spotify' : 'youtube_music',
      externalUrl: url,
      addedAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({
      ...prev,
      tracks: [trk, ...prev.tracks],
      albums: prev.albums.map((a) =>
        a.id === albumId ? { ...a, trackIds: [trk.id, ...a.trackIds] } : a
      ),
    }));
    setStreamLinkTitle('');
    setStreamLinkArtist('');
    setStreamLinkUrl('');
    onMajorChange?.();
    onNotify(`"${trk.title}" adicionada ao álbum de vinil.`);
  };

  // --- Álbuns & Uploads ---
  const handleCreateAlbum = () => {
    const title = newAlbumTitle.trim();
    if (!title) return;
    const created: MusicAlbum = {
      id: generateId('alb'),
      title,
      artist: newAlbumArtist.trim() || 'Artista do Espaço',
      vinylColor: newAlbumVinylColor,
      labelColor: newAlbumLabelColor,
      year: String(new Date().getFullYear()),
      genre: newAlbumGenre.trim() || 'Original',
      trackIds: [],
      createdAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({ ...prev, albums: [created, ...prev.albums] }));
    setSelectedAlbumId(created.id);
    setTargetAlbumId(created.id);
    setNewAlbumTitle('');
    setNewAlbumArtist('');
    setNewAlbumOpen(false);
    onMajorChange?.();
    onNotify(`Álbum "${created.title}" prensado em vinil.`);
  };

  const handleUploadTrackToAlbum = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const albumId = selectedAlbumId || data.albums[0]?.id;
    if (!albumId) return;
    const added: MusicTrack[] = [];
    const uploadQueue: Array<{ trackId: string; blobId: string; file: File }> = [];
    for (const file of Array.from(files)) {
      const trackId = generateId('trk');
      const blobId = generateId('trk');
      await saveBlob(blobId, file, { name: file.name, type: file.type || 'audio/mpeg' });
      added.push({
        id: trackId,
        albumId,
        title: file.name.replace(/\.[^.]+$/, ''),
        artist: selectedAlbum?.artist || 'Importado',
        duration: 120,
        blobId,
        source: 'upload',
        addedAt: new Date().toISOString(),
      });
      uploadQueue.push({ trackId, blobId, file });
    }
    onUpdateData((prev) => ({
      ...prev,
      tracks: [...added, ...prev.tracks],
      albums: prev.albums.map((a) =>
        a.id === albumId
          ? { ...a, trackIds: [...added.map((t) => t.id), ...a.trackIds] }
          : a
      ),
    }));
    onMajorChange?.();
    onNotify(`${added.length} faixa(s) adicionada(s) ao álbum.`);
    if (hasDriveConnection() && uploadQueue.length > 0) {
      void (async () => {
        for (const item of uploadQueue) {
          try {
            const uploaded = await uploadMusicAudioToDrive({
              fileName: item.file.name,
              blob: item.file,
              blobId: item.blobId,
            });
            if (uploaded?.driveFileId) {
              onUpdateData((prev) => ({
                ...prev,
                tracks: prev.tracks.map((t) =>
                  t.id === item.trackId ? { ...t, driveFileId: uploaded.driveFileId } : t
                ),
              }));
            }
          } catch {
            // Keep local IndexedDB copy safely
          }
        }
      })();
    }
  };

  const handleUploadSfxFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const folderId = activeSfxFolderId === 'todas' ? null : activeSfxFolderId;
    const iconMeta = SFX_ICON_OPTIONS.find((o) => o.id === sfxSaveIcon) || SFX_ICON_OPTIONS[0];
    const items: SfxAudioItem[] = [];
    const uploadQueue: Array<{ sfxId: string; blobId: string; file: File }> = [];
    for (const f of Array.from(files)) {
      const sfxId = generateId('sfx');
      const blobId = generateId('sfx');
      await saveBlob(blobId, f, { name: f.name, type: f.type || 'audio/wav' });
      items.push({
        id: sfxId,
        name: f.name.replace(/\.[^.]+$/, ''),
        folderId,
        iconId: iconMeta.id,
        color: iconMeta.color,
        blobId,
        duration: 2.0,
        source: 'upload',
        category: 'Importado',
        createdAt: new Date().toISOString(),
      });
      uploadQueue.push({ sfxId, blobId, file: f });
    }
    onUpdateData((prev) => ({ ...prev, sfxItems: [...items, ...prev.sfxItems] }));
    onMajorChange?.();
    onNotify(`${items.length} efeito(s) sonoro(s) adicionado(s).`);
    if (hasDriveConnection() && uploadQueue.length > 0) {
      void (async () => {
        for (const item of uploadQueue) {
          try {
            const uploaded = await uploadMusicAudioToDrive({
              fileName: item.file.name,
              blob: item.file,
              blobId: item.blobId,
            });
            if (uploaded?.driveFileId) {
              onUpdateData((prev) => ({
                ...prev,
                sfxItems: prev.sfxItems.map((s) =>
                  s.id === item.sfxId ? { ...s, driveFileId: uploaded.driveFileId } : s
                ),
              }));
            }
          } catch {
            // Keep local IndexedDB copy safely
          }
        }
      })();
    }
  };

  const selectedAlbum = useMemo(
    () => data.albums.find((a) => a.id === selectedAlbumId) || data.albums[0] || null,
    [data.albums, selectedAlbumId]
  );

  const selectedPlaylist = useMemo(
    () => (selectedPlaylistId ? data.playlists.find((p) => p.id === selectedPlaylistId) || null : null),
    [data.playlists, selectedPlaylistId]
  );

  const displayedTracks = useMemo(() => {
    if (selectedPlaylist) {
      return selectedPlaylist.trackIds
        .map((id) => data.tracks.find((t) => t.id === id))
        .filter((t): t is MusicTrack => Boolean(t));
    }
    if (selectedAlbum) {
      return data.tracks.filter((t) => t.albumId === selectedAlbum.id);
    }
    return data.tracks;
  }, [data.tracks, selectedAlbum, selectedPlaylist]);

  const currentPlayingTrack = useMemo(
    () => data.tracks.find((t) => t.id === playingTrackId) || null,
    [data.tracks, playingTrackId]
  );

  const filteredSfxItems = useMemo(() => {
    if (activeSfxFolderId === 'todas') return data.sfxItems;
    return data.sfxItems.filter((s) => (s.folderId ?? null) === activeSfxFolderId);
  }, [data.sfxItems, activeSfxFolderId]);

  const sameEmailAsAccount =
    Boolean(connectedEmail && data.streamingEmail) &&
    connectedEmail?.trim().toLowerCase() === data.streamingEmail?.trim().toLowerCase();

  const customization = useCustomization();
  const showDesc = Boolean(customization?.settings.chrome.showCardDescriptions);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-transparent">
      {/* Mobile-only navigation bar (desktop uses Sidebar) */}
      <div className="lg:hidden px-3 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-sidebar)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <nav
          aria-label="Sub-ferramentas do módulo Músico"
          className="flex flex-wrap items-center gap-1"
        >
          {MUSIC_TABS.map(({ id, label, desc, icon: Icon }) => {
            const active = activeTool === id;
            return (
              <AccessibleTooltip key={id} title={label} content={desc} side="bottom">
                <button
                  type="button"
                  onClick={() => onChangeTool(id)}
                  aria-label={label}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] border border-[var(--cg-border)]'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] border border-transparent'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#EC4899]' : ''}`} />
                  <span className="cg-legend">{label}</span>
                </button>
              </AccessibleTooltip>
            );
          })}
        </nav>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {activeTool === 'estudio' && (
          <div className={studioSubMode === 'daw' || studioSubMode === 'soundcraft' ? 'h-full flex flex-col' : 'min-h-full flex flex-col'}>
            {/* 3 Dedicated Studio Sub-Tabs Bar */}
            <div className="px-3.5 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div
                role="tablist"
                aria-label="Sub-módulos do Estúdio Musical"
                className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-xs"
              >
                {(
                  [
                    {
                      id: 'sequenciador',
                      label: 'Sequenciador',
                      desc: 'Matriz rítmica e melódica de 16 passos com presets, swing e escalas.',
                      icon: AudioLines,
                    },
                    {
                      id: 'soundcraft',
                      label: 'SoundCraft',
                      desc: 'Importe MP3/WAV/OGG, grave microfone, corte, fade e EQ de 3 bandas.',
                      icon: Waves,
                    },
                    {
                      id: 'daw',
                      label: 'DAW Multipista',
                      desc: 'Console multipista com régua de compassos, Solo/Mute, automação e Piano-Roll.',
                      icon: Layers,
                    },
                  ] as const
                ).map(({ id, label, desc, icon: Icon }) => {
                  const active = studioSubMode === id;
                  return (
                    <AccessibleTooltip key={id} title={label} content={desc} side="bottom">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setStudioSubMode(id)}
                        className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--cg-accent)] text-white shadow-sm'
                            : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{label}</span>
                      </button>
                    </AccessibleTooltip>
                  );
                })}
              </div>
            </div>

            {/* Aba 3 — DAW Multipista & Piano-Roll (kept mounted so user's MIDI tracks are never wiped) */}
            <div className={studioSubMode === 'daw' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
              <DawConsolePanel
                active={activeTool === 'estudio' && studioSubMode === 'daw'}
                bpm={bpm}
                onChangeBpm={(next) => setBpm(clampBpm(next, 112))}
                onNotify={onNotify}
                pendingImport={pendingDawImport}
                onConsumePendingImport={() => setPendingDawImport(null)}
                onExportWavToAlbum={async (wavBlob, title) => {
                  const albumId = targetAlbumId || data.albums[0]?.id;
                  if (!albumId) {
                    onNotify('Crie um álbum na aba Álbuns primeiro.');
                    return;
                  }
                  const blobId = generateId('trk');
                  await saveBlob(blobId, wavBlob, { name: `${title}.wav`, type: 'audio/wav' });
                  const trk: MusicTrack = {
                    id: generateId('trk'),
                    albumId,
                    title,
                    artist: saveTrackArtist.trim() || 'DAW O-DIRÃ',
                    duration: Math.round((60 / Math.max(40, bpm)) * 4),
                    blobId,
                    source: 'estudio',
                    addedAt: new Date().toISOString(),
                  };
                  onUpdateData((prev) => ({
                    ...prev,
                    tracks: [trk, ...prev.tracks],
                    albums: prev.albums.map((a) =>
                      a.id === albumId ? { ...a, trackIds: [trk.id, ...a.trackIds] } : a
                    ),
                  }));
                  onMajorChange?.();
                  onNotify(`"${title}" gravada no álbum de vinil.`);
                }}
              />
            </div>

            {/* Aba 1 — Sequenciador (Dedicated 16-Step Matrix, Presets, Swing, Scale, Volume/Pan, WAV & Direct Send) */}
            {studioSubMode === 'sequenciador' && (
              <div className="flex-1 p-4 max-w-6xl w-full mx-auto space-y-4">
                {/* Header & Transport Controls */}
                <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <AccessibleTooltip
                      title="Sequenciador (16 Passos)"
                      content="Programe batidas e linhas melódicas com swing, escala musical, volume/pan por canal e presets prontos. Clique direito no canal para opções rápidas."
                      side="bottom"
                    >
                      <h2 className="text-sm font-semibold text-[var(--cg-ink)] cursor-default">
                        Sequenciador Rítmico &amp; Melódico
                      </h2>
                    </AccessibleTooltip>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePreviewBeat}
                        className={`inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                          beatPreviewPlaying
                            ? 'border-[#EC4899] bg-[#EC4899]/15 text-[#F472B6]'
                            : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]'
                        }`}
                      >
                        {beatPreviewPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{beatPreviewPlaying ? 'Parar batida' : 'Ouvir batida'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleExportBeatWav}
                        title="Baixar batida diretamente em arquivo .WAV"
                        className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[#EC4899] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Exportar .WAV</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleLoadBeatIntoStudio()}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)] cursor-pointer"
                      >
                        <Waves className="w-3.5 h-3.5" />
                        <span>Enviar para SoundCraft</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSendBeatToDaw}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg bg-[#EC4899] text-white hover:bg-[#DB2777] cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>Enviar para DAW</span>
                      </button>
                    </div>
                  </div>

                  {/* BPM, Swing, Scale & Rhythm Presets Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--cg-border)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)]">
                        <span>BPM</span>
                        <input
                          type="number"
                          min={60}
                          max={200}
                          value={bpmDraft}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setBpmDraft(raw);
                            const n = Number(raw);
                            if (Number.isFinite(n) && n >= 60 && n <= 200) {
                              setBpm(Math.round(n));
                            }
                          }}
                          onBlur={() => {
                            const next = clampBpm(Number(bpmDraft), bpm);
                            setBpm(next);
                            setBpmDraft(String(next));
                          }}
                          className="w-12 bg-transparent text-[var(--cg-ink)] text-xs font-mono tabular-nums text-right focus:outline-none"
                        />
                      </label>

                      <label
                        title="Atraso de Swing nos tempos ímpares (0% a 65%)"
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)]"
                      >
                        <span>Swing</span>
                        <input
                          type="range"
                          min={0}
                          max={65}
                          step={1}
                          value={beatSwing}
                          onChange={(e) => setBeatSwing(clampSwing(Number(e.target.value)))}
                          aria-label="Swing do sequenciador"
                          className="w-20 accent-[#EC4899]"
                        />
                        <span className="font-mono tabular-nums text-[var(--cg-ink)] w-8 text-right">
                          {beatSwing}%
                        </span>
                      </label>

                      <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)]">
                        <span>Escala</span>
                        <select
                          value={beatScale}
                          onChange={(e) => setBeatScale(e.target.value as MusicalScaleId)}
                          aria-label="Escala Musical"
                          className="bg-transparent text-[var(--cg-ink)] text-xs focus:outline-none"
                        >
                          {MUSICAL_SCALES.map((sc) => (
                            <option key={sc.id} value={sc.id} className="bg-[#0E1116] text-white">
                              {sc.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* 5 Rhythm Presets */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-[var(--cg-ink-muted)] mr-1">
                        Presets:
                      </span>
                      {SEQUENCER_RHYTHM_PRESETS.map((preset) => {
                        const isActive = activePresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            title={`${preset.label} (${preset.bpm} BPM · ${preset.description})`}
                            onClick={() => handleApplyRhythmPreset(preset)}
                            className={`inline-flex items-center h-8 px-2.5 text-xs rounded-lg border cursor-pointer transition-colors ${
                              isActive
                                ? 'border-[#EC4899] bg-[#EC4899]/15 text-[#F472B6] font-medium'
                                : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={handleClearAllSequencer}
                        title="Limpar todos os canais da matriz"
                        className="inline-flex items-center gap-1 h-8 px-2.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] hover:border-[#FCA5A5]/50 cursor-pointer"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        <span>Limpar</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 5x16 Step Matrix with Bar/Step Ruler, Per-Channel Volume/Pan & Context Menu */}
                <div className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 overflow-x-auto">
                  <div className="min-w-[780px] space-y-2">
                    {/* Step Ruler Header */}
                    <div className="flex items-center gap-2 pb-1.5 border-b border-[var(--cg-border)]">
                      <span className="w-20 text-[10px] font-mono uppercase tracking-wider text-[var(--cg-ink-muted)] shrink-0">
                        Canal
                      </span>
                      <span className="w-[184px] text-[10px] font-mono uppercase tracking-wider text-[var(--cg-ink-muted)] shrink-0 text-center">
                        Vol / Pan
                      </span>
                      <div className="grid grid-cols-16 gap-1.5 flex-1">
                        {Array.from({ length: 16 }).map((_, stepIdx) => {
                          const isBeatStart = stepIdx % 4 === 0;
                          const isCurrent = beatPlayStep === stepIdx;
                          return (
                            <div
                              key={stepIdx}
                              className={`text-center text-[10px] font-mono py-0.5 rounded ${
                                isCurrent
                                  ? 'bg-[#EC4899]/30 text-white font-semibold'
                                  : isBeatStart
                                  ? 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] font-semibold'
                                  : 'text-[var(--cg-ink-muted)]'
                              }`}
                            >
                              {stepIdx + 1}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 5 Channels */}
                    {SEQUENCER_ROW_META.map((rowMeta, rIdx) => {
                      const vol = rowVolumes[rIdx] ?? 0.85;
                      const pan = rowPans[rIdx] ?? 0;
                      const panLabel =
                        pan === 0
                          ? 'C'
                          : pan < 0
                          ? `L${Math.round(-pan * 100)}`
                          : `R${Math.round(pan * 100)}`;
                      return (
                        <div
                          key={rowMeta.id}
                          onContextMenu={(e) => openSequencerRowContextMenu(e, rIdx)}
                          className="flex items-center gap-2 py-1 px-1 rounded-lg hover:bg-[var(--cg-surface-soft)]/50 transition-colors"
                        >
                          <div className="w-20 shrink-0 flex items-center justify-between gap-1">
                            <span className="text-xs font-medium text-[var(--cg-ink)] truncate">
                              {rowMeta.label}
                            </span>
                            <button
                              type="button"
                              title={`Gerar ritmo aleatório em ${rowMeta.label}`}
                              aria-label={`Aleatorizar ${rowMeta.label}`}
                              onClick={() => handleRandomizeSequencerRow(rIdx)}
                              className="p-1 rounded text-[var(--cg-ink-muted)] hover:text-[#F472B6] cursor-pointer"
                            >
                              <Dices className="w-3 h-3" />
                            </button>
                          </div>

                          {/* Individual Row Volume & Pan Controls */}
                          <div className="w-[184px] flex items-center justify-between gap-2 shrink-0 h-8 px-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]">
                            <label
                              title={`Volume de ${rowMeta.label}: ${Math.round(vol * 100)}%`}
                              className="inline-flex items-center gap-1 text-[10px] text-[var(--cg-ink-muted)]"
                            >
                              <Volume2 className="w-3 h-3 shrink-0" />
                              <input
                                type="range"
                                min={0}
                                max={1.2}
                                step={0.05}
                                value={vol}
                                aria-label={`Volume ${rowMeta.label}`}
                                onChange={(e) => {
                                  const nextVal = Number(e.target.value);
                                  setRowVolumes((prev) =>
                                    prev.map((v, idx) => (idx === rIdx ? nextVal : v))
                                  );
                                }}
                                className="w-12 accent-[var(--cg-accent)]"
                              />
                            </label>
                            <label
                              title={`Pan de ${rowMeta.label}: ${panLabel}`}
                              className="inline-flex items-center gap-1 text-[10px] text-[var(--cg-ink-muted)]"
                            >
                              <span className="font-mono text-[9px] w-6 text-right tabular-nums">
                                {panLabel}
                              </span>
                              <input
                                type="range"
                                min={-1}
                                max={1}
                                step={0.05}
                                value={pan}
                                aria-label={`Pan ${rowMeta.label}`}
                                onChange={(e) => {
                                  const nextPan = Number(e.target.value);
                                  setRowPans((prev) =>
                                    prev.map((p, idx) => (idx === rIdx ? nextPan : p))
                                  );
                                }}
                                className="w-11 accent-[#EC4899]"
                              />
                            </label>
                          </div>

                          <div className="grid grid-cols-16 gap-1.5 flex-1">
                            {beatGrid[rIdx].map((active, cIdx) => {
                              const isCurrentCol = beatPlayStep === cIdx;
                              const noteHint = rowMeta.melodic
                                ? getScaleNoteForStep(beatScale, rIdx === 3 ? 0 : 1, cIdx).note
                                : null;
                              return (
                                <button
                                  key={cIdx}
                                  type="button"
                                  title={
                                    noteHint
                                      ? `${rowMeta.label} · Passo ${cIdx + 1} (${noteHint})`
                                      : `${rowMeta.label} · Passo ${cIdx + 1}`
                                  }
                                  aria-label={`${rowMeta.label} passo ${cIdx + 1}`}
                                  onClick={() => {
                                    setActivePresetId(null);
                                    setBeatGrid((prev) =>
                                      prev.map((row, r) =>
                                        r === rIdx ? row.map((v, c) => (c === cIdx ? !v : v)) : row
                                      )
                                    );
                                  }}
                                  className={`h-8 rounded-md transition-colors cursor-pointer flex items-center justify-center text-[9px] font-mono ${
                                    active
                                      ? isCurrentCol
                                        ? 'bg-[#F472B6] border border-white text-white shadow-[0_0_10px_rgba(244,114,182,0.85)]'
                                        : rowMeta.melodic
                                        ? 'bg-[#8B5CF6] border border-[#A78BFA] text-white/90'
                                        : 'bg-[#EC4899] border border-[#F472B6] text-white/90'
                                      : isCurrentCol
                                      ? 'bg-white/15 border border-white/40'
                                      : cIdx % 4 === 0
                                      ? 'bg-[#1D2430] border border-[#2D3647] hover:border-[#475569]'
                                      : 'bg-[#12161E] border border-[#222936] hover:border-[#334155]'
                                  }`}
                                >
                                  {active && noteHint ? noteHint : ''}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Aba 2 — SoundCraft (Dedicated Audio Studio: Import, Mic Record, Waveform, Trim, Fade, 3-Band EQ, Save to Vinyl/SFX) */}
            {studioSubMode === 'soundcraft' && (
              <div className="flex-1 min-h-0 flex flex-col">
                <div
                  onContextMenu={openSoundCraftContextMenu}
                  className="px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cg-ink)] mr-1">
                      <Mic className="w-3.5 h-3.5 text-[#EC4899]" />
                      <span>Destino SoundCraft</span>
                    </span>
                    <input
                      type="text"
                      value={saveTrackTitle}
                      onChange={(e) => setSaveTrackTitle(e.target.value)}
                      placeholder="Nome da faixa ou SFX"
                      className="h-8 px-2.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] w-44"
                    />
                    <input
                      type="text"
                      value={saveTrackArtist}
                      onChange={(e) => setSaveTrackArtist(e.target.value)}
                      placeholder="Artista"
                      className="h-8 px-2.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] w-32"
                    />
                    <select
                      value={targetAlbumId}
                      onChange={(e) => setTargetAlbumId(e.target.value)}
                      aria-label="Álbum de destino"
                      className="h-8 px-2.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                    >
                      {data.albums.map((alb) => (
                        <option key={alb.id} value={alb.id}>
                          Vinil: {alb.title}
                        </option>
                      ))}
                    </select>
                    <select
                      value={sfxSaveIcon}
                      onChange={(e) => setSfxSaveIcon(e.target.value as SfxIconId)}
                      aria-label="Ícone do SFX"
                      className="h-8 px-2.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                    >
                      {SFX_ICON_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          Ícone: {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleNormalizeSoundCraftAudio()}
                      title="Normalizar pico do áudio para -0.5 dBFS"
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Normalizar</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSendSoundCraftToDaw}
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Enviar para DAW</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveStudioToAlbum()}
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg bg-[#EC4899] text-white hover:bg-[#DB2777] cursor-pointer"
                    >
                      <Disc3 className="w-3.5 h-3.5" />
                      <span>Salvar no Álbum (Vinil)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveStudioAsSfx()}
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] cursor-pointer"
                    >
                      <Folder className="w-3.5 h-3.5" />
                      <span>Salvar como SFX</span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 flex flex-col bg-[#090C10]">
                  <SoundCraftTab
                    project={studioProj}
                    onUpdate={(patch) => setStudioProj((prev) => ({ ...prev, ...patch }))}
                    onNotify={onNotify}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {activeTool === 'banco_sfx' && (
          <div className="max-w-6xl mx-auto p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <AccessibleTooltip
                title="Banco de SFX Online"
                content="Ouça efeitos prontos, edite no Estúdio, baixe em WAV ou salve com ícone nas pastas do Espaço."
                side="bottom"
              >
                <h2 className="text-base font-semibold text-[var(--cg-ink)] cursor-default">
                  Banco de Efeitos Sonoros
                </h2>
              </AccessibleTooltip>
              <div className="flex items-center gap-2">
                <select
                  value={sfxFolderTarget || ''}
                  onChange={(e) => setSfxFolderTarget(e.target.value || null)}
                  aria-label="Pasta de destino para salvar SFX"
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                >
                  <option value="">Sem pasta (raiz)</option>
                  {data.sfxFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      Pasta: {f.name}
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--cg-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={sfxQuery}
                    onChange={(e) => setSfxQuery(e.target.value)}
                    placeholder="Buscar SFX..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] w-48"
                  />
                </div>
              </div>
            </div>

            {/* Category filter */}
            <div className="flex flex-wrap items-center gap-1.5">
              {SFX_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSfxCat(c)}
                  className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                    sfxCat === c
                      ? 'bg-[#EC4899]/15 border-[#EC4899] text-[#F472B6] font-medium'
                      : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Synthesized Ready-to-Use & Editable SFX Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredCatalog.map((item) => (
                <AccessibleTooltip key={item.id} title={item.name} content={item.description} side="top">
                  <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${item.color}22`, color: item.color }}
                        >
                          {renderSfxGlyph(item.iconId, 'w-4 h-4')}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                            {item.category} · {item.durationSec.toFixed(1)}s · {item.sourceLabel}
                          </div>
                        </div>
                      </div>
                    </div>

                    {showDesc && (
                      <p className="text-xs text-[var(--cg-ink-muted)] leading-relaxed">
                        {item.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--cg-border)]">
                      <button
                        type="button"
                        onClick={() => handlePreviewCatalogSfx(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)]"
                      >
                        <Play className="w-3 h-3" />
                        Ouvir
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveCatalogSfxToFolder(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                      >
                        <Plus className="w-3 h-3" />
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleEditCatalogSfxInStudio(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                      >
                        <AudioLines className="w-3 h-3" />
                        Editar
                      </button>
                      <AccessibleTooltip content="Baixar WAV para o PC" side="top">
                        <button
                          type="button"
                          onClick={() => handleDownloadCatalogSfx(item)}
                          aria-label={`Baixar ${item.name} em WAV`}
                          className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </AccessibleTooltip>
                      <AccessibleTooltip content="Explorar variações online" side="top">
                        <a
                          href={item.externalSearchUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Explorar ${item.name} online`}
                          className="p-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] ml-auto"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </AccessibleTooltip>
                    </div>
                  </div>
                </AccessibleTooltip>
              ))}
            </div>

            {/* External Sound Databases */}
            <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                Portais externos CC0
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {SFX_DATABASE_PORTALS.map((portal) => (
                  <AccessibleTooltip key={portal.name} title={portal.name} content={portal.desc} side="top">
                    <a
                      href={portal.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] px-3 py-2.5 hover:border-[#EC4899] transition-colors flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                        {portal.name}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--cg-ink-muted)] shrink-0" />
                    </a>
                  </AccessibleTooltip>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTool === 'streaming' && (
          <div className="max-w-5xl mx-auto p-4 space-y-4">
            <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <AccessibleTooltip
                  title="Spotify & YouTube Music"
                  content="Conecte o e-mail da sua conta para pesquisar faixas e importar referências musicais diretamente para os discos de vinil."
                  side="bottom"
                >
                  <h2 className="text-base font-semibold text-[var(--cg-ink)] cursor-default">
                    Conexão Spotify &amp; YouTube Music
                  </h2>
                </AccessibleTooltip>
                {sameEmailAsAccount && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#4ADE80]">
                    <Cloud className="w-3.5 h-3.5" />
                    Mesmo e-mail da conta conectada
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder={connectedEmail || 'seu-email@gmail.com'}
                  className="flex-1 min-w-[220px] px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                />
                {connectedEmail && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmailInput(connectedEmail);
                      onUpdateData((prev) => ({ ...prev, streamingEmail: connectedEmail }));
                      onNotify(`Vinculado ao e-mail ${connectedEmail}.`);
                    }}
                    className="px-3 py-2 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
                  >
                    Usar e-mail do login
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveStreamingEmail}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)]"
                >
                  Conectar conta
                </button>
              </div>
            </section>

            {/* Pesquisar no Spotify / YouTube Music */}
            <section className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[var(--cg-ink)]">
                Pesquisar músicas no Spotify ou YouTube Music
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]">
                  <button
                    type="button"
                    onClick={() => setStreamProvider('spotify')}
                    className={`px-3 py-1 text-xs rounded-md font-medium ${
                      streamProvider === 'spotify'
                        ? 'bg-[#1DB954] text-black'
                        : 'text-[var(--cg-ink-muted)]'
                    }`}
                  >
                    Spotify
                  </button>
                  <button
                    type="button"
                    onClick={() => setStreamProvider('youtube_music')}
                    className={`px-3 py-1 text-xs rounded-md font-medium ${
                      streamProvider === 'youtube_music'
                        ? 'bg-[#EF4444] text-white'
                        : 'text-[var(--cg-ink-muted)]'
                    }`}
                  >
                    YouTube Music
                  </button>
                </div>

                <input
                  type="text"
                  value={streamSearch}
                  onChange={(e) => setStreamSearch(e.target.value)}
                  placeholder="Nome da música, trilha, álbum ou artista..."
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                />
                <a
                  href={buildStreamingSearchUrl(streamProvider, streamSearch)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#EC4899] text-white hover:bg-[#DB2777]"
                >
                  <Search className="w-3.5 h-3.5" />
                  Pesquisar no {streamProvider === 'spotify' ? 'Spotify' : 'YT Music'}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </section>

            {/* Incorporar & Salvar faixa externa no disco */}
            <section className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[var(--cg-ink)]">
                Incorporar & usar faixa/álbum no Espaço
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="url"
                  value={streamLinkUrl}
                  onChange={(e) => setStreamLinkUrl(e.target.value)}
                  placeholder="Cole URL do Spotify (open.spotify.com/track/...) ou YouTube Music"
                  className="sm:col-span-2 px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                />
                <input
                  type="text"
                  value={streamLinkTitle}
                  onChange={(e) => setStreamLinkTitle(e.target.value)}
                  placeholder="Título da música"
                  className="px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                />
                <input
                  type="text"
                  value={streamLinkArtist}
                  onChange={(e) => setStreamLinkArtist(e.target.value)}
                  placeholder="Artista / Compositor"
                  className="px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePreviewStreamLink}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)]"
                >
                  <Play className="w-3.5 h-3.5" />
                  Pré-visualizar player
                </button>
                <select
                  value={targetAlbumId}
                  onChange={(e) => setTargetAlbumId(e.target.value)}
                  aria-label="Álbum de destino para faixa"
                  className="px-2.5 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                >
                  {data.albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      Álbum: {a.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddStreamTrackToAlbum}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)]"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Salvar no Disco de Vinil
                </button>
              </div>

              {previewEmbedUrl && (
                <div className="pt-2">
                  <iframe
                    src={previewEmbedUrl}
                    title="Player incorporado"
                    width="100%"
                    height="152"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    className="rounded-xl border border-[var(--cg-border)]"
                  />
                </div>
              )}
            </section>
          </div>
        )}

        {activeTool === 'albuns' && (
          <div className="max-w-6xl mx-auto p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <AccessibleTooltip
                title="Discos de Vinil & Playlists"
                content="Organize suas músicas em álbuns com toca-discos giratório e playlists."
                side="bottom"
              >
                <h2 className="text-base font-semibold text-[var(--cg-ink)] cursor-default">
                  Discos de Vinil &amp; Playlists
                </h2>
              </AccessibleTooltip>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => trackUploadInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importar MP3/WAV
                </button>
                <button
                  type="button"
                  onClick={() => setNewAlbumOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg bg-[#EC4899] text-white hover:bg-[#DB2777] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Novo Disco de Vinil
                </button>
                <input
                  ref={trackUploadInputRef}
                  type="file"
                  accept="audio/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleUploadTrackToAlbum(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {newAlbumOpen && (
              <div className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 space-y-3">
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={newAlbumTitle}
                    onChange={(e) => setNewAlbumTitle(e.target.value)}
                    placeholder="Título do álbum..."
                    className="px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  />
                  <input
                    type="text"
                    value={newAlbumArtist}
                    onChange={(e) => setNewAlbumArtist(e.target.value)}
                    placeholder="Artista / Projeto..."
                    className="px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  />
                  <input
                    type="text"
                    value={newAlbumGenre}
                    onChange={(e) => setNewAlbumGenre(e.target.value)}
                    placeholder="Gênero (ex: Synthwave, RPG)"
                    className="px-3 py-2 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--cg-ink-muted)]">
                    <div className="flex items-center gap-1.5">
                      <span>Cor do vinil:</span>
                      {VINYL_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewAlbumVinylColor(c)}
                          className={`w-5 h-5 rounded-full border-2 ${
                            newAlbumVinylColor === c ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                          aria-label={`Cor do vinil ${c}`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span>Rótulo:</span>
                      {LABEL_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewAlbumLabelColor(c)}
                          className={`w-5 h-5 rounded-full border-2 ${
                            newAlbumLabelColor === c ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                          aria-label={`Cor do rótulo ${c}`}
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateAlbum}
                    className="px-4 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white"
                  >
                    Criar Disco
                  </button>
                </div>
              </div>
            )}

            {/* Featured Turntable Player Deck (Toca-Discos com Braço e Agulha SVG) */}
            {selectedAlbum && (() => {
              const deckTracks = data.tracks.filter((t) => t.albumId === selectedAlbum.id);
              const deckPlaying =
                isPlaying && currentPlayingTrack?.albumId === selectedAlbum.id;
              return (
                <div className="rounded-2xl border border-[var(--cg-border)] bg-gradient-to-br from-[#131822] via-[#0F131B] to-[#17121E] p-5 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl">
                  <div className="flex items-center gap-6">
                    {/* Turntable Plinth + Vinyl Record + Animated SVG Tonearm */}
                    <div className="relative w-52 h-44 rounded-2xl bg-[#0B0E14] border border-white/10 shadow-[inset_0_2px_12px_rgba(0,0,0,0.7)] flex items-center pl-4 shrink-0 overflow-visible">
                      {/* Subtle platter strobe LED */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-2.5 bottom-2.5 w-2 h-2 rounded-full transition-colors ${
                          deckPlaying
                            ? 'bg-[#EC4899] shadow-[0_0_8px_rgba(236,72,153,0.9)]'
                            : 'bg-slate-600'
                        }`}
                      />
                      {/* Spinning Vinyl Record */}
                      <div
                        className={`relative w-36 h-36 rounded-full shadow-[0_12px_30px_rgba(0,0,0,0.7)] border border-white/15 flex items-center justify-center overflow-hidden ${
                          deckPlaying ? 'animate-spin' : ''
                        }`}
                        style={{
                          animationDuration: deckPlaying ? '3.8s' : undefined,
                          background: `repeating-radial-gradient(circle at center, ${selectedAlbum.vinylColor} 0px, ${selectedAlbum.vinylColor} 2.5px, rgba(255,255,255,0.08) 3.2px, ${selectedAlbum.vinylColor} 5.2px)`,
                        }}
                      >
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full pointer-events-none"
                          style={{
                            background:
                              'conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.18) 28deg, transparent 60deg, transparent 180deg, rgba(255,255,255,0.12) 215deg, transparent 250deg)',
                          }}
                        />
                        <div
                          className="relative z-10 w-14 h-14 rounded-full border-2 border-black/50 flex items-center justify-center shadow-[inset_0_2px_6px_rgba(0,0,0,0.5)]"
                          style={{ backgroundColor: selectedAlbum.labelColor }}
                        >
                          <div className="w-9 h-9 rounded-full border border-white/25 flex items-center justify-center">
                            <div className="w-3.5 h-3.5 rounded-full bg-[#0E1116] border border-white/50 shadow-inner" />
                          </div>
                        </div>
                      </div>

                      {/* Sleek SVG Tonearm (rotates 22deg onto vinyl when playing, 0deg at rest) */}
                      <div className="absolute right-1.5 top-2 z-20">
                        <VinylTonearmSvg playing={deckPlaying} size="lg" />
                      </div>
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-[#EC4899]/15 text-[#F472B6] border border-[#EC4899]/30">
                        {deckPlaying ? 'Agulha no Vinil · 33 RPM' : 'Toca-Discos em Repouso'}
                      </span>
                      <h3 className="text-base font-semibold text-white truncate">
                        {selectedAlbum.title}
                      </h3>
                      <p className="text-xs text-[var(--cg-ink-muted)] truncate">
                        {selectedAlbum.artist} · {selectedAlbum.genre} · {deckTracks.length}{' '}
                        {deckTracks.length === 1 ? 'faixa' : 'faixas'}
                      </p>
                      {deckPlaying && currentPlayingTrack && (
                        <p className="text-xs text-[#F472B6] font-medium truncate">
                          Tocando agora: {currentPlayingTrack.title}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (deckPlaying) {
                        togglePlayPause();
                      } else if (
                        currentPlayingTrack?.albumId === selectedAlbum.id &&
                        activeAudioUrl
                      ) {
                        togglePlayPause();
                      } else if (deckTracks[0]) {
                        void playTrack(deckTracks[0]);
                      } else {
                        onNotify('Adicione ou importe faixas neste disco antes de tocar.');
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-semibold shadow-lg cursor-pointer shrink-0 transition-colors"
                  >
                    {deckPlaying ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pausar Vinil</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Tocar Vinil</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })()}

            {/* Vinyl Disc Shelf */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {data.albums.map((alb) => {
                const active = !selectedPlaylist && selectedAlbum?.id === alb.id;
                const isThisAlbumPlaying =
                  isPlaying && currentPlayingTrack?.albumId === alb.id;
                const count = data.tracks.filter((t) => t.albumId === alb.id).length;
                return (
                  <button
                    key={alb.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlaylistId(null);
                      setSelectedAlbumId(alb.id);
                    }}
                    onContextMenu={(e) => openAlbumContextMenu(e, alb)}
                    className={`group text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                      active
                        ? 'border-[#EC4899] bg-[var(--cg-surface)] shadow-lg'
                        : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)]'
                    }`}
                  >
                    {/* Vinyl record graphic with anisotropic light sheen + SVG tonearm */}
                    <div className="relative mx-auto w-36 h-32 mb-3 flex items-center justify-center">
                      <div
                        className={`relative w-28 h-28 rounded-full shadow-[0_12px_28px_rgba(0,0,0,0.55)] border border-white/15 flex items-center justify-center transition-transform overflow-hidden ${
                          isThisAlbumPlaying ? 'animate-spin' : 'group-hover:rotate-12'
                        }`}
                        style={{
                          animationDuration: isThisAlbumPlaying ? '4s' : undefined,
                          background: `repeating-radial-gradient(circle at center, ${alb.vinylColor} 0px, ${alb.vinylColor} 2.5px, rgba(255,255,255,0.07) 3.2px, ${alb.vinylColor} 5px)`,
                        }}
                      >
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full pointer-events-none"
                          style={{
                            background:
                              'conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.16) 28deg, transparent 60deg, transparent 180deg, rgba(255,255,255,0.12) 215deg, transparent 250deg)',
                          }}
                        />
                        <div
                          className="relative z-10 w-11 h-11 rounded-full border-2 border-black/50 flex items-center justify-center shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)]"
                          style={{ backgroundColor: alb.labelColor }}
                        >
                          <div className="w-7 h-7 rounded-full border border-white/20 flex items-center justify-center">
                            <div className="w-3 h-3 rounded-full bg-[#0E1116] border border-white/40 shadow-inner" />
                          </div>
                        </div>
                      </div>
                      <div className="absolute -right-1 top-1 z-20">
                        <VinylTonearmSvg playing={isThisAlbumPlaying} size="sm" />
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                      {alb.title}
                    </div>
                    <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                      {alb.artist} · {count} {count === 1 ? 'faixa' : 'faixas'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Playlists + Tracklist */}
            <div className="grid lg:grid-cols-[260px_1fr] gap-5">
              {/* Playlists column */}
              <aside className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--cg-ink)]">
                  <ListMusic className="w-4 h-4 text-[#1DB954]" />
                  Playlists (Estilo Spotify)
                </div>
                <div className="space-y-1">
                  {data.playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => setSelectedPlaylistId(pl.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between ${
                        selectedPlaylistId === pl.id
                          ? 'bg-[#1DB954]/15 text-[#4ADE80] font-medium'
                          : 'text-[var(--cg-ink-muted)] hover:bg-[var(--cg-surface-soft)] hover:text-[var(--cg-ink)]'
                      }`}
                    >
                      <span className="truncate">{pl.name}</span>
                      <span className="font-mono text-[10px] opacity-75">{pl.trackIds.length}</span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--cg-border)]">
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="Nova playlist..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPlaylistName.trim()) return;
                      const created = {
                        id: generateId('pl'),
                        name: newPlaylistName.trim(),
                        trackIds: [],
                        createdAt: new Date().toISOString(),
                      };
                      onUpdateData((prev) => ({
                        ...prev,
                        playlists: [...prev.playlists, created],
                      }));
                      setSelectedPlaylistId(created.id);
                      setNewPlaylistName('');
                    }}
                    className="p-1.5 rounded-lg bg-[var(--cg-accent)] text-white"
                    aria-label="Criar playlist"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </aside>

              {/* Tracklist */}
              <div className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[var(--cg-ink)]">
                      {selectedPlaylist
                        ? `Playlist: ${selectedPlaylist.name}`
                        : selectedAlbum?.title || 'Todas as faixas'}
                    </h3>
                    <p className="text-xs text-[var(--cg-ink-muted)]">
                      {selectedPlaylist
                        ? `${displayedTracks.length} faixa(s) na fila`
                        : `${selectedAlbum?.artist || ''} · ${selectedAlbum?.genre || ''}`}
                    </p>
                  </div>
                </div>

                {displayedTracks.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[var(--cg-ink-muted)]">
                    Nenhuma faixa neste disco ainda. Crie no Estúdio, importe MP3/WAV ou conecte faixas do Spotify / YouTube Music.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--cg-border)]">
                    {displayedTracks.map((trk, idx) => {
                      const active = playingTrackId === trk.id;
                      return (
                        <div
                          key={trk.id}
                          onContextMenu={(e) => openTrackContextMenu(e, trk)}
                          className={`py-2.5 px-2 flex items-center justify-between gap-3 rounded-lg transition-colors ${
                            active ? 'bg-[#EC4899]/10' : 'hover:bg-[var(--cg-surface-soft)]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => void playTrack(trk)}
                              className="w-8 h-8 rounded-full bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] flex items-center justify-center text-[var(--cg-ink)] hover:border-[#EC4899] shrink-0"
                              aria-label={`Tocar ${trk.title}`}
                            >
                              {active && isPlaying ? (
                                <Pause className="w-3.5 h-3.5 text-[#EC4899]" />
                              ) : (
                                <Play className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[var(--cg-ink)] truncate">
                                {idx + 1}. {trk.title}
                              </div>
                              <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                                {trk.artist} ·{' '}
                                {trk.source === 'spotify'
                                  ? 'Spotify'
                                  : trk.source === 'youtube_music'
                                  ? 'YouTube Music'
                                  : trk.source === 'estudio'
                                  ? 'Estúdio O-Dirã'
                                  : 'Arquivo local'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {data.playlists[0] && (
                              <button
                                type="button"
                                title="Adicionar à playlist"
                                onClick={() => {
                                  const targetPlId = selectedPlaylistId || data.playlists[0].id;
                                  onUpdateData((prev) => ({
                                    ...prev,
                                    playlists: prev.playlists.map((p) =>
                                      p.id === targetPlId && !p.trackIds.includes(trk.id)
                                        ? { ...p, trackIds: [...p.trackIds, trk.id] }
                                        : p
                                    ),
                                  }));
                                  onNotify('Faixa adicionada à playlist.');
                                }}
                                className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[#4ADE80]"
                              >
                                <Heart className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Remover faixa"
                              onClick={() => {
                                if (trk.blobId) void deleteBlob(trk.blobId);
                                onUpdateData((prev) => ({
                                  ...prev,
                                  tracks: prev.tracks.filter((t) => t.id !== trk.id),
                                  albums: prev.albums.map((a) => ({
                                    ...a,
                                    trackIds: a.trackIds.filter((id) => id !== trk.id),
                                  })),
                                  playlists: prev.playlists.map((p) => ({
                                    ...p,
                                    trackIds: p.trackIds.filter((id) => id !== trk.id),
                                  })),
                                }));
                              }}
                              className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTool === 'sfx_pasta' && (
          <div className="max-w-6xl mx-auto p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <AccessibleTooltip
                title="Pastas & Efeitos Sonoros"
                content="Organize efeitos sonoros em pastas ou soltos e escolha um ícone para cada áudio."
                side="bottom"
              >
                <h2 className="text-base font-semibold text-[var(--cg-ink)] cursor-default">
                  Pastas &amp; Efeitos Sonoros
                </h2>
              </AccessibleTooltip>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newSfxFolderName}
                  onChange={(e) => setNewSfxFolderName(e.target.value)}
                  placeholder="Nova pasta SFX..."
                  className="h-9 px-3 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] w-40"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newSfxFolderName.trim()) return;
                    const f = {
                      id: generateId('sf'),
                      name: newSfxFolderName.trim(),
                      parentId: null,
                      color: '#38BDF8',
                      createdAt: new Date().toISOString(),
                    };
                    onUpdateData((prev) => ({
                      ...prev,
                      sfxFolders: [...prev.sfxFolders, f],
                    }));
                    setActiveSfxFolderId(f.id);
                    setNewSfxFolderName('');
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  Criar pasta
                </button>
                <button
                  type="button"
                  onClick={() => sfxUploadInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importar SFX
                </button>
                <input
                  ref={sfxUploadInputRef}
                  type="file"
                  accept="audio/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleUploadSfxFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {/* Folder bar */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSfxFolderId('todas')}
                className={`px-3 py-1.5 text-xs rounded-lg border ${
                  activeSfxFolderId === 'todas'
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                    : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)]'
                }`}
              >
                Todos ({data.sfxItems.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveSfxFolderId(null)}
                className={`px-3 py-1.5 text-xs rounded-lg border ${
                  activeSfxFolderId === null
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                    : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)]'
                }`}
              >
                Soltos (sem pasta)
              </button>
              {data.sfxFolders.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveSfxFolderId(f.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border ${
                    activeSfxFolderId === f.id
                      ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                      : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)]'
                  }`}
                >
                  <Folder className="w-3.5 h-3.5" style={{ color: f.color }} />
                  <span>{f.name}</span>
                </button>
              ))}
            </div>

            {filteredSfxItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--cg-border)] py-14 text-center space-y-2">
                <p className="text-sm text-[var(--cg-ink-muted)]">
                  Nenhum efeito sonoro nesta pasta ainda.
                </p>
                <button
                  type="button"
                  onClick={() => onChangeTool('banco_sfx')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Explorar Banco de SFX Online
                </button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredSfxItems.map((sfx) => (
                  <div
                    key={sfx.id}
                    className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingIconSfxId((cur) => (cur === sfx.id ? null : sfx.id))
                        }
                        title="Trocar ícone deste SFX"
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-white/10 hover:scale-105 transition-transform"
                        style={{ backgroundColor: `${sfx.color}22`, color: sfx.color }}
                      >
                        {renderSfxGlyph(sfx.iconId, 'w-5 h-5')}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                          {sfx.name}
                        </div>
                        <div className="text-[11px] text-[var(--cg-ink-muted)]">
                          {sfx.category} · {sfx.duration.toFixed(1)}s
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          let blob = sfx.blobId ? await getBlob(sfx.blobId) : null;
                          if (!blob && sfx.driveFileId && hasDriveConnection()) {
                            blob = await downloadMusicAudioFromDrive({
                              driveFileId: sfx.driveFileId,
                              blobId: sfx.blobId || `sfx_${sfx.id}`,
                              fileName: `${sfx.name}.wav`,
                            });
                          }
                          if (blob) playBlobOnce(blob);
                        }}
                        className="p-2 rounded-lg bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)]"
                        aria-label={`Ouvir ${sfx.name}`}
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {editingIconSfxId === sfx.id && (
                      <div className="p-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] grid grid-cols-5 gap-1">
                        {SFX_ICON_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            title={opt.label}
                            onClick={() => {
                              onUpdateData((prev) => ({
                                ...prev,
                                sfxItems: prev.sfxItems.map((it) =>
                                  it.id === sfx.id
                                    ? { ...it, iconId: opt.id, color: opt.color }
                                    : it
                                ),
                              }));
                              setEditingIconSfxId(null);
                            }}
                            className={`p-1.5 rounded flex items-center justify-center hover:bg-[var(--cg-surface-soft)] ${
                              sfx.iconId === opt.id ? 'ring-1 ring-[var(--cg-accent)]' : ''
                            }`}
                            style={{ color: opt.color }}
                          >
                            {renderSfxGlyph(opt.id, 'w-4 h-4')}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--cg-border)]">
                      <select
                        value={sfx.folderId || ''}
                        onChange={(e) => {
                          const nextFolder = e.target.value || null;
                          onUpdateData((prev) => ({
                            ...prev,
                            sfxItems: prev.sfxItems.map((it) =>
                              it.id === sfx.id ? { ...it, folderId: nextFolder } : it
                            ),
                          }));
                        }}
                        aria-label={`Pasta de ${sfx.name}`}
                        className="px-2 py-1 text-[11px] rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] max-w-[140px]"
                      >
                        <option value="">Sem pasta</option>
                        {data.sfxFolders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="Baixar áudio"
                          onClick={async () => {
                            let blob = sfx.blobId ? await getBlob(sfx.blobId) : null;
                            if (!blob && sfx.driveFileId && hasDriveConnection()) {
                              blob = await downloadMusicAudioFromDrive({
                                driveFileId: sfx.driveFileId,
                                blobId: sfx.blobId || `sfx_${sfx.id}`,
                                fileName: `${sfx.name}.wav`,
                              });
                            }
                            if (blob) triggerBlobDownload(`${sfx.name}.wav`, blob);
                          }}
                          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Excluir SFX"
                          onClick={() => {
                            if (sfx.blobId) void deleteBlob(sfx.blobId);
                            onUpdateData((prev) => ({
                              ...prev,
                              sfxItems: prev.sfxItems.filter((it) => it.id !== sfx.id),
                            }));
                          }}
                          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Persistent Spotify-like Bottom Audio Player Bar */}
      {(currentPlayingTrack || activeEmbedUrl) && (
        <div className="border-t border-[var(--cg-border)] bg-[#0E1116] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <audio
            ref={audioElRef}
            src={activeAudioUrl || undefined}
            onTimeUpdate={(e) => setProgressSec(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDurationSec(e.currentTarget.duration || 0)}
            onEnded={() => setIsPlaying(false)}
          />

          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-full bg-[#111827] border border-[#EC4899]/60 flex items-center justify-center shrink-0 ${
                isPlaying ? 'animate-spin' : ''
              }`}
              style={{ animationDuration: '4s' }}
            >
              <Disc3 className="w-4 h-4 text-[#EC4899]" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {currentPlayingTrack?.title || 'Player'}
              </div>
              <div className="text-[11px] text-[#94A3B8] truncate">
                {currentPlayingTrack?.artist || ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stepQueue(-1)}
              className="p-1.5 text-[#94A3B8] hover:text-white"
              aria-label="Faixa anterior"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={togglePlayPause}
              className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 transition-transform"
              aria-label={isPlaying ? 'Pausar' : 'Tocar'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => stepQueue(1)}
              className="p-1.5 text-[#94A3B8] hover:text-white"
              aria-label="Próxima faixa"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                audioElRef.current?.pause();
                setIsPlaying(false);
                setPlayingTrackId(null);
                setActiveEmbedUrl(null);
              }}
              className="p-1.5 text-[#94A3B8] hover:text-white"
              aria-label="Parar reprodução"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeAudioUrl && durationSec > 0 && (
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#94A3B8] min-w-[160px]">
              <span>{Math.floor(progressSec)}s</span>
              <input
                type="range"
                min={0}
                max={durationSec}
                value={progressSec}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setProgressSec(val);
                  if (audioElRef.current) audioElRef.current.currentTime = val;
                }}
                className="w-28 accent-[#EC4899]"
              />
              <span>{Math.floor(durationSec)}s</span>
            </div>
          )}

          {activeEmbedUrl && (
            <div className="w-full pt-1">
              <iframe
                src={activeEmbedUrl}
                title="Stream ativo"
                width="100%"
                height="80"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                className="rounded-lg border border-[var(--cg-border)]"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
