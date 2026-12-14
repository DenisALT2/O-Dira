import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Edit3,
  Music,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AccessibleTooltip } from '../../../components/ui';

export interface FnfGamePanelProps {
  bestScore: number;
  onSaveBest: (score: number) => void;
  onNotify?: (msg: string) => void;
}

type Lane = 0 | 1 | 2 | 3; // 0: Left, 1: Down, 2: Up, 3: Right
type NoteKind = 'normal' | 'hold' | 'danger';
type Difficulty = 'Fácil' | 'Normal' | 'Difícil';
type Pose = 'idle' | 'left' | 'down' | 'up' | 'right' | 'miss';
type Judgment = 'Sick!!' | 'Good' | 'Bad' | 'Miss' | '';

interface ChartNote {
  id: string;
  time: number; // seconds
  lane: Lane;
  kind: NoteKind;
  duration: number; // >0 for hold notes
  hit?: boolean;
  missed?: boolean;
  holding?: boolean;
}

interface FnfTrack {
  id: string;
  name: string;
  difficulty: Difficulty;
  bpm: number;
  duration: number; // seconds
  opponentName: string;
  opponentColor: string;
  scale: number[]; // MIDI-like Hz for synth lead
  bass: number[];
  notes: ChartNote[];
  isCustom?: boolean;
}

const CUSTOM_CHARTS_KEY = 'odira_fnf_custom_charts_v1';

const LANE_COLORS: readonly string[] = ['#EC4899', '#38BDF8', '#22C55E', '#F59E0B'];
const LANE_ARROWS: readonly string[] = ['←', '↓', '↑', '→'];
const LANE_KEYS_LABEL: readonly string[] = ['D / ←', 'F / ↓', 'J / ↑', 'K / →'];

function keyToLane(key: string): Lane | null {
  const k = key.toLowerCase();
  if (k === 'arrowleft' || k === 'd') return 0;
  if (k === 'arrowdown' || k === 'f') return 1;
  if (k === 'arrowup' || k === 'j') return 2;
  if (k === 'arrowright' || k === 'k') return 3;
  return null;
}

function laneToPose(lane: Lane): Pose {
  if (lane === 0) return 'left';
  if (lane === 1) return 'down';
  if (lane === 2) return 'up';
  return 'right';
}

function generateProceduralChart(
  seed: number,
  bpm: number,
  bars: number,
  density: number,
  dangerChance: number,
  holdChance: number
): ChartNote[] {
  const notes: ChartNote[] = [];
  const beatSec = 60 / bpm;
  const stepSec = beatSec / 2; // eighth notes
  const totalSteps = bars * 8;
  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  let lastLane: Lane = 0;
  for (let step = 4; step < totalSteps; step++) {
    if (rand() > density) continue;
    const lane = ((lastLane + 1 + Math.floor(rand() * 3)) % 4) as Lane;
    lastLane = lane;
    const time = step * stepSec;
    const r = rand();
    let kind: NoteKind = 'normal';
    let duration = 0;
    if (r < dangerChance) {
      kind = 'danger';
    } else if (r < dangerChance + holdChance) {
      kind = 'hold';
      duration = beatSec * (rand() > 0.5 ? 1 : 0.5);
    }
    notes.push({
      id: `n-${step}-${lane}`,
      time,
      lane,
      kind,
      duration,
    });
  }
  return notes;
}

const BUILTIN_TRACKS: FnfTrack[] = [
  {
    id: 'bopeebo_neon',
    name: 'Bopeebo Neon',
    difficulty: 'Fácil',
    bpm: 110,
    duration: 36,
    opponentName: 'DJ Pulse',
    opponentColor: '#A855F7',
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    bass: [130.81, 130.81, 146.83, 164.81],
    notes: generateProceduralChart(101, 110, 16, 0.35, 0.0, 0.14),
  },
  {
    id: 'synthwave_alley',
    name: 'Synthwave Alley',
    difficulty: 'Normal',
    bpm: 128,
    duration: 42,
    opponentName: 'Vex Cypher',
    opponentColor: '#06B6D4',
    scale: [293.66, 329.63, 349.23, 440.0, 523.25, 587.33],
    bass: [146.83, 116.54, 130.81, 110.0],
    notes: generateProceduralChart(202, 128, 22, 0.48, 0.06, 0.16),
  },
  {
    id: 'cyber_overdrive',
    name: 'Cyber Overdrive',
    difficulty: 'Normal',
    bpm: 142,
    duration: 44,
    opponentName: 'Kira Volt',
    opponentColor: '#EC4899',
    scale: [329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
    bass: [164.81, 130.81, 146.83, 123.47],
    notes: generateProceduralChart(303, 142, 26, 0.56, 0.1, 0.16),
  },
  {
    id: 'odira_final_boss',
    name: 'O-DIRÃ Final Boss',
    difficulty: 'Difícil',
    bpm: 162,
    duration: 48,
    opponentName: 'Arconte Glitch',
    opponentColor: '#EF4444',
    scale: [277.18, 329.63, 369.99, 415.3, 493.88, 554.37],
    bass: [138.59, 123.47, 110.0, 103.83],
    notes: generateProceduralChart(404, 162, 32, 0.68, 0.14, 0.18),
  },
];

function loadCustomCharts(): FnfTrack[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_CHARTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FnfTrack[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomCharts(charts: FnfTrack[]): void {
  try {
    window.localStorage.setItem(CUSTOM_CHARTS_KEY, JSON.stringify(charts));
  } catch {
    // ignore quota errors
  }
}

function CharacterAvatar({
  name,
  color,
  pose,
  bop,
  side,
}: {
  name: string;
  color: string;
  pose: Pose;
  bop: number;
  side: 'left' | 'right';
}) {
  const offsetX = pose === 'left' ? -10 : pose === 'right' ? 10 : 0;
  const offsetY = pose === 'up' ? -10 : pose === 'down' ? 10 : 0;
  const scaleY = 1 - bop * 0.06;
  const scaleX = 1 + bop * 0.04;
  const isMiss = pose === 'miss';

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        className="relative w-20 h-24 flex items-center justify-center transition-transform duration-75"
        style={{
          transform: `translate(${offsetX}px, ${offsetY}px) scale(${scaleX}, ${scaleY})`,
        }}
      >
        <svg viewBox="0 0 80 96" className="w-full h-full drop-shadow-md">
          {/* Body */}
          <rect
            x="22"
            y="46"
            width="36"
            height="36"
            rx="10"
            fill={isMiss ? '#64748B' : color}
            opacity={0.92}
          />
          {/* Head */}
          <circle
            cx="40"
            cy="28"
            r="18"
            fill={side === 'right' ? '#FDE68A' : '#E2E8F0'}
            stroke={isMiss ? '#EF4444' : color}
            strokeWidth="3"
          />
          {/* Eyes */}
          {isMiss ? (
            <>
              <path d="M31 24 L37 30 M37 24 L31 30" stroke="#EF4444" strokeWidth="2.2" />
              <path d="M43 24 L49 30 M49 24 L43 30" stroke="#EF4444" strokeWidth="2.2" />
            </>
          ) : (
            <>
              <circle cx="34" cy="26" r="2.6" fill="#0F172A" />
              <circle cx="46" cy="26" r="2.6" fill="#0F172A" />
            </>
          )}
          {/* Mouth */}
          {pose !== 'idle' && !isMiss ? (
            <ellipse cx="40" cy="35" rx="5" ry="4" fill="#0F172A" />
          ) : (
            <path
              d={isMiss ? 'M34 37 Q40 32 46 37' : 'M34 34 Q40 39 46 34'}
              stroke="#0F172A"
              strokeWidth="2.2"
              fill="none"
            />
          )}
          {/* Mic */}
          <line
            x1={side === 'left' ? 58 : 22}
            y1="58"
            x2={side === 'left' ? 68 : 12}
            y2="46"
            stroke="#94A3B8"
            strokeWidth="3"
          />
          <circle cx={side === 'left' ? 69 : 11} cy="44" r="4.5" fill="#CBD5E1" />
        </svg>
      </div>
      <span className="text-[11px] font-bold text-[var(--cg-ink)] truncate max-w-[96px]">
        {name}
      </span>
      <span className="text-[10px] font-mono uppercase text-[var(--cg-ink-muted)]">
        {pose === 'idle' ? '♪ Beat' : pose}
      </span>
    </div>
  );
}

export function FnfGamePanel({ bestScore, onSaveBest, onNotify }: FnfGamePanelProps) {
  const [customCharts, setCustomCharts] = useState<FnfTrack[]>(() => loadCustomCharts());
  const allTracks = [...BUILTIN_TRACKS, ...customCharts];

  const [selectedTrackId, setSelectedTrackId] = useState<string>(BUILTIN_TRACKS[0].id);
  const selectedTrack = allTracks.find((t) => t.id === selectedTrackId) ?? BUILTIN_TRACKS[0];

  const [mode, setMode] = useState<'play' | 'editor'>('play');
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [gameResult, setGameResult] = useState<'none' | 'win' | 'lose'>('none');

  // HUD state
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [health, setHealth] = useState(50); // 0..100
  const [judgment, setJudgment] = useState<Judgment>('');
  const [playerPose, setPlayerPose] = useState<Pose>('idle');
  const [opponentPose, setOpponentPose] = useState<Pose>('idle');
  const [beatBop, setBeatBop] = useState(0);
  const [progress, setProgress] = useState(0);

  // Imported audio buffer
  const [importedAudioUrl, setImportedAudioUrl] = useState<string | null>(null);
  const [importedTrackName, setImportedTrackName] = useState<string | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Editor state
  const [edName, setEdName] = useState('Meu Chart Custom');
  const [edBpm, setEdBpm] = useState(120);
  const [edNotes, setEdNotes] = useState<ChartNote[]>(() =>
    generateProceduralChart(777, 120, 8, 0.35, 0.05, 0.1)
  );
  const [edNoteKind, setEdNoteKind] = useState<NoteKind>('normal');

  // Engine refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const notesRef = useRef<ChartNote[]>([]);
  const pressedLanesRef = useRef<Set<Lane>>(new Set());
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const healthRef = useRef(50);
  const lastStepPlayedRef = useRef(-1);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const ensureAudioCtx = useCallback((): AudioContext => {
    if (!audioCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const playSynthStep = useCallback(
    (step: number, track: FnfTrack) => {
      if (mutedRef.current || audioBufferRef.current) return;
      const ctx = ensureAudioCtx();
      const now = ctx.currentTime;

      // Kick on 0, 4
      if (step % 4 === 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.13);
      }

      // Snare on 2, 6
      if (step % 4 === 2) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(90, now + 0.08);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      }

      // Bassline
      const bassFreq = track.bass[Math.floor(step / 4) % track.bass.length];
      if (step % 2 === 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bassFreq, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
      }

      // Opponent vocal synth on alternating bars
      if (step % 2 === 1 && step % 8 < 4) {
        const leadFreq = track.scale[(step * 3) % track.scale.length];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(leadFreq, now);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.13);
        setOpponentPose(laneToPose((step % 4) as Lane));
      }
    },
    [ensureAudioCtx]
  );

  const playHitSfx = useCallback(
    (good: boolean, lane: Lane) => {
      if (mutedRef.current) return;
      const ctx = ensureAudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = good ? 'triangle' : 'sawtooth';
      const freqs = [329.63, 392.0, 440.0, 523.25];
      osc.frequency.setValueAtTime(good ? freqs[lane] : 110, now);
      gain.gain.setValueAtTime(good ? 0.14 : 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (good ? 0.12 : 0.18));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    },
    [ensureAudioCtx]
  );

  const stopGame = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {
        // ignore
      }
      audioSourceRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const startGame = useCallback(() => {
    stopGame();
    const ctx = ensureAudioCtx();
    notesRef.current = selectedTrack.notes.map((n) => ({
      ...n,
      hit: false,
      missed: false,
      holding: false,
    }));
    scoreRef.current = 0;
    comboRef.current = 0;
    healthRef.current = 50;
    lastStepPlayedRef.current = -1;

    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setHealth(50);
    setJudgment('');
    setGameResult('none');
    setPlayerPose('idle');
    setOpponentPose('idle');
    setProgress(0);
    setIsPlaying(true);

    startTimeRef.current = performance.now();

    if (audioBufferRef.current && importedAudioUrl && selectedTrack.id === 'imported_audio') {
      const src = ctx.createBufferSource();
      src.buffer = audioBufferRef.current;
      src.connect(ctx.destination);
      src.start(0);
      audioSourceRef.current = src;
    }
  }, [ensureAudioCtx, importedAudioUrl, selectedTrack, stopGame]);

  const registerMiss = useCallback(
    (lane: Lane, penalty = 9) => {
      comboRef.current = 0;
      healthRef.current = Math.max(0, healthRef.current - penalty);
      setCombo(0);
      setHealth(healthRef.current);
      setJudgment('Miss');
      setPlayerPose('miss');
      playHitSfx(false, lane);
      if (healthRef.current <= 0) {
        stopGame();
        setGameResult('lose');
      }
    },
    [playHitSfx, stopGame]
  );

  const handleLanePress = useCallback(
    (lane: Lane) => {
      if (!isPlaying) return;
      pressedLanesRef.current.add(lane);
      const elapsed = (performance.now() - startTimeRef.current) / 1000;

      // Find closest unhit note in this lane
      let bestNote: ChartNote | null = null;
      let bestDiff = Infinity;
      for (const n of notesRef.current) {
        if (n.lane !== lane || n.hit || n.missed) continue;
        const diff = Math.abs(n.time - elapsed);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestNote = n;
        }
      }

      if (bestNote && bestDiff <= 0.19) {
        if (bestNote.kind === 'danger') {
          bestNote.hit = true;
          registerMiss(lane, 18);
          return;
        }
        bestNote.hit = true;
        if (bestNote.kind === 'hold' && bestNote.duration > 0) {
          bestNote.holding = true;
        }
        let pts = 100;
        let j: Judgment = 'Bad';
        if (bestDiff <= 0.065) {
          pts = 350;
          j = 'Sick!!';
        } else if (bestDiff <= 0.12) {
          pts = 200;
          j = 'Good';
        }
        comboRef.current += 1;
        scoreRef.current += pts + Math.min(250, comboRef.current * 5);
        healthRef.current = Math.min(100, healthRef.current + (j === 'Sick!!' ? 5 : 3));

        setCombo(comboRef.current);
        setMaxCombo((prev) => Math.max(prev, comboRef.current));
        setScore(scoreRef.current);
        setHealth(healthRef.current);
        setJudgment(j);
        setPlayerPose(laneToPose(lane));
        playHitSfx(true, lane);
      } else {
        // Ghost tap penalty
        registerMiss(lane, 4);
      }
    },
    [isPlaying, playHitSfx, registerMiss]
  );

  const handleLaneRelease = useCallback((lane: Lane) => {
    pressedLanesRef.current.delete(lane);
    for (const n of notesRef.current) {
      if (n.lane === lane && n.holding) {
        n.holding = false;
      }
    }
  }, []);

  // Keyboard bindings
  useEffect(() => {
    if (!isPlaying) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const lane = keyToLane(e.key);
      if (lane !== null) {
        e.preventDefault();
        handleLanePress(lane);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const lane = keyToLane(e.key);
      if (lane !== null) {
        handleLaneRelease(lane);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleLanePress, handleLaneRelease, isPlaying]);

  // 60 FPS Canvas & Rhythm Loop
  useEffect(() => {
    if (!isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const beatSec = 60 / selectedTrack.bpm;
    const stepSec = beatSec / 2;
    const scrollSpeed = 320; // px per second
    const hitLineY = 54;

    const tick = () => {
      const elapsed = (performance.now() - startTimeRef.current) / 1000;
      setProgress(Math.min(1, elapsed / selectedTrack.duration));

      // Beat bop pulse
      const beatPhase = (elapsed % beatSec) / beatSec;
      setBeatBop(Math.max(0, 1 - beatPhase * 4));

      // Synth step
      const currentStep = Math.floor(elapsed / stepSec);
      if (currentStep > lastStepPlayedRef.current) {
        lastStepPlayedRef.current = currentStep;
        playSynthStep(currentStep, selectedTrack);
      }

      // Check misses & hold ticks
      for (const n of notesRef.current) {
        if (!n.hit && !n.missed && elapsed - n.time > 0.2) {
          n.missed = true;
          if (n.kind !== 'danger') {
            registerMiss(n.lane, 8);
          }
        }
        if (n.holding && elapsed <= n.time + n.duration) {
          if (pressedLanesRef.current.has(n.lane)) {
            scoreRef.current += 2;
            setScore(scoreRef.current);
          } else {
            n.holding = false;
          }
        }
      }

      // Render
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Background grid
      ctx.fillStyle = '#090D16';
      ctx.fillRect(0, 0, w, h);
      const laneW = w / 4;

      for (let i = 0; i < 4; i++) {
        const x = i * laneW;
        const pressed = pressedLanesRef.current.has(i as Lane);
        ctx.fillStyle = pressed ? `${LANE_COLORS[i]}26` : i % 2 === 0 ? '#0E1525' : '#0B111E';
        ctx.fillRect(x, 0, laneW, h);

        // Receptor circle at hitLineY
        const cx = x + laneW / 2;
        ctx.beginPath();
        ctx.arc(cx, hitLineY, 22, 0, Math.PI * 2);
        ctx.fillStyle = pressed ? `${LANE_COLORS[i]}66` : 'rgba(255,255,255,0.06)';
        ctx.fill();
        ctx.lineWidth = pressed ? 3 : 2;
        ctx.strokeStyle = LANE_COLORS[i];
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(LANE_ARROWS[i], cx, hitLineY);
      }

      // Hit line
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, hitLineY);
      ctx.lineTo(w, hitLineY);
      ctx.stroke();

      // Notes
      for (const n of notesRef.current) {
        if (n.hit && !n.holding) continue;
        const dt = n.time - elapsed;
        const y = hitLineY + dt * scrollSpeed;
        const endY = y + n.duration * scrollSpeed;
        if (endY < -30 || y > h + 40) continue;

        const cx = n.lane * laneW + laneW / 2;
        const color = n.kind === 'danger' ? '#EF4444' : LANE_COLORS[n.lane];

        // Hold tail
        if (n.kind === 'hold' && n.duration > 0) {
          const tailTop = Math.max(hitLineY, y);
          if (endY > tailTop) {
            ctx.fillStyle = `${color}66`;
            ctx.fillRect(cx - 8, tailTop, 16, endY - tailTop);
          }
        }

        if (!n.hit) {
          ctx.beginPath();
          ctx.arc(cx, y, 19, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = n.kind === 'danger' ? '#FEF08A' : '#FFFFFF';
          ctx.stroke();

          ctx.fillStyle = '#090D16';
          ctx.font = 'bold 16px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(n.kind === 'danger' ? '☠' : LANE_ARROWS[n.lane], cx, y);
        }
      }

      // Check track finish
      if (elapsed >= selectedTrack.duration) {
        stopGame();
        setGameResult('win');
        if (scoreRef.current > bestScore) {
          onSaveBest(scoreRef.current);
          onNotify?.(`Novo recorde em Five Night Fucking Slá: ${scoreRef.current} pts!`);
        }
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [bestScore, isPlaying, onNotify, onSaveBest, playSynthStep, registerMiss, selectedTrack, stopGame]);

  useEffect(() => () => stopGame(), [stopGame]);

  // Audio import + automatic beat detection
  const handleImportAudio = async (file: File) => {
    try {
      const ctx = ensureAudioCtx();
      const arrayBuf = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf);
      audioBufferRef.current = decoded;
      const url = URL.createObjectURL(file);
      setImportedAudioUrl(url);
      setImportedTrackName(file.name.replace(/\.[^.]+$/, ''));

      // Simple energy peak beat detection on channel 0
      const ch = decoded.getChannelData(0);
      const sr = decoded.sampleRate;
      const winSize = Math.floor(sr * 0.08);
      const energies: number[] = [];
      for (let i = 0; i < ch.length; i += winSize) {
        let sum = 0;
        const end = Math.min(i + winSize, ch.length);
        for (let j = i; j < end; j++) sum += ch[j] * ch[j];
        energies.push(sum / (end - i));
      }
      const avg = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
      const threshold = avg * 1.45;
      const detectedNotes: ChartNote[] = [];
      let lastTime = -0.3;
      let laneCursor = 0;
      for (let idx = 1; idx < energies.length - 1; idx++) {
        const t = (idx * winSize) / sr;
        if (
          energies[idx] > threshold &&
          energies[idx] >= energies[idx - 1] &&
          energies[idx] >= energies[idx + 1] &&
          t - lastTime >= 0.24 &&
          t >= 1.0 &&
          t <= Math.min(decoded.duration - 1, 90)
        ) {
          lastTime = t;
          const lane = (laneCursor % 4) as Lane;
          laneCursor += 1 + (idx % 2);
          detectedNotes.push({
            id: `imp-${idx}`,
            time: t,
            lane,
            kind: 'normal',
            duration: 0,
          });
        }
      }

      const importedTrack: FnfTrack = {
        id: 'imported_audio',
        name: `🎵 ${file.name.replace(/\.[^.]+$/, '')}`,
        difficulty: 'Normal',
        bpm: 128,
        duration: Math.min(decoded.duration, 90),
        opponentName: 'Audio Wave',
        opponentColor: '#38BDF8',
        scale: [261.63, 329.63, 392.0, 523.25],
        bass: [130.81, 146.83],
        notes: detectedNotes,
        isCustom: true,
      };

      const nextCustom = [
        importedTrack,
        ...customCharts.filter((c) => c.id !== 'imported_audio'),
      ];
      setCustomCharts(nextCustom);
      setSelectedTrackId('imported_audio');
      onNotify?.(`Faixa importada com ${detectedNotes.length} batidas detectadas!`);
    } catch {
      onNotify?.('Não foi possível decodificar o arquivo de áudio.');
    }
  };

  // Editor helpers
  const toggleEditorCell = (step: number, lane: Lane) => {
    const stepSec = 60 / edBpm / 2;
    const time = Number((step * stepSec).toFixed(3));
    const existing = edNotes.find(
      (n) => n.lane === lane && Math.abs(n.time - time) < 0.03
    );
    if (existing) {
      setEdNotes((prev) => prev.filter((n) => n.id !== existing.id));
    } else {
      setEdNotes((prev) => [
        ...prev,
        {
          id: `ed-${step}-${lane}-${Date.now()}`,
          time,
          lane,
          kind: edNoteKind,
          duration: edNoteKind === 'hold' ? stepSec * 2 : 0,
        },
      ]);
    }
  };

  const handleSaveEditorChart = () => {
    const id = `custom_${Date.now()}`;
    const newTrack: FnfTrack = {
      id,
      name: edName.trim() || 'Chart Custom',
      difficulty: 'Normal',
      bpm: edBpm,
      duration: Math.max(20, Math.ceil((32 * (60 / edBpm)) / 2) + 4),
      opponentName: 'Custom Rival',
      opponentColor: '#F59E0B',
      scale: [261.63, 293.66, 329.63, 392.0, 440.0],
      bass: [130.81, 146.83, 164.81, 110.0],
      notes: [...edNotes].sort((a, b) => a.time - b.time),
      isCustom: true,
    };
    const next = [...customCharts.filter((c) => c.id !== 'imported_audio'), newTrack];
    saveCustomCharts(next);
    setCustomCharts(next);
    setSelectedTrackId(id);
    setMode('play');
    onNotify?.(`Chart "${newTrack.name}" salvo localmente!`);
  };

  const handleDeleteCustomChart = (id: string) => {
    const next = customCharts.filter((c) => c.id !== id);
    saveCustomCharts(next);
    setCustomCharts(next);
    if (selectedTrackId === id) setSelectedTrackId(BUILTIN_TRACKS[0].id);
  };

  return (
    <div className="h-full flex flex-col gap-2.5 p-3 max-w-5xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]">
        <div className="flex items-center gap-2 flex-wrap">
          <Music className="w-4 h-4 text-pink-400" />
          <span className="text-sm font-bold text-[var(--cg-ink)]">Five Night Fucking Slá</span>
          <select
            value={selectedTrackId}
            onChange={(e) => {
              stopGame();
              setSelectedTrackId(e.target.value);
            }}
            aria-label="Selecionar faixa"
            className="text-xs px-2 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)]"
          >
            {allTracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.difficulty} · {t.bpm} BPM)
              </option>
            ))}
          </select>
          {selectedTrack.isCustom && selectedTrack.id !== 'imported_audio' && (
            <AccessibleTooltip content="Remover chart customizado" side="bottom">
              <button
                type="button"
                onClick={() => handleDeleteCustomChart(selectedTrack.id)}
                className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                aria-label="Remover chart"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </AccessibleTooltip>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <AccessibleTooltip content="Importar .mp3/.ogg/.wav com detecção automática de batidas" side="bottom">
            <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{importedTrackName ? 'Trocar Áudio' : 'Importar Áudio'}</span>
              <input
                type="file"
                accept=".mp3,.ogg,.wav,audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportAudio(f);
                }}
              />
            </label>
          </AccessibleTooltip>

          <AccessibleTooltip content="Alternar entre Jogar e Editor de Chart" side="bottom">
            <button
              type="button"
              onClick={() => {
                stopGame();
                setMode((m) => (m === 'play' ? 'editor' : 'play'));
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
                mode === 'editor'
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                  : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{mode === 'editor' ? 'Voltar ao Jogo' : 'Chart Editor'}</span>
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content={muted ? 'Ativar som' : 'Silenciar'} side="bottom">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
              aria-label="Alternar som"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </AccessibleTooltip>

          <span className="text-xs font-mono px-2 py-1 rounded-lg bg-[var(--cg-bg)] text-amber-300">
            Recorde: {bestScore}
          </span>
        </div>
      </div>

      {mode === 'editor' ? (
        <div className="flex-1 min-h-0 flex flex-col gap-2.5 p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                value={edName}
                onChange={(e) => setEdName(e.target.value)}
                placeholder="Nome do Chart"
                className="text-xs px-2.5 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)]"
              />
              <label className="text-xs text-[var(--cg-ink-muted)] flex items-center gap-1">
                BPM:
                <input
                  type="number"
                  min={80}
                  max={200}
                  value={edBpm}
                  onChange={(e) => setEdBpm(Math.max(80, Math.min(200, Number(e.target.value) || 120)))}
                  className="w-16 text-xs px-2 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)]"
                />
              </label>
              <div className="flex items-center gap-1">
                {(['normal', 'hold', 'danger'] as NoteKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setEdNoteKind(k)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                      edNoteKind === k
                        ? 'bg-[var(--cg-accent)] text-white'
                        : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
                    }`}
                  >
                    {k === 'normal' ? 'Normal' : k === 'hold' ? 'Hold' : 'Perigo ☠'}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEdNotes([])}
                className="px-2.5 py-1 rounded-lg border border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={handleSaveEditorChart}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Salvar Chart ({edNotes.length} notas)
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto grid grid-cols-5 gap-1 text-center text-[11px] font-mono">
            <div className="text-[var(--cg-ink-muted)]">Step</div>
            {LANE_ARROWS.map((a, idx) => (
              <div key={a} style={{ color: LANE_COLORS[idx] }} className="font-bold">
                {a}
              </div>
            ))}
            {Array.from({ length: 32 }).map((_, step) => {
              const stepSec = 60 / edBpm / 2;
              const time = Number((step * stepSec).toFixed(3));
              return (
                <div key={step} className="contents">
                  <div className="py-1 text-[var(--cg-ink-muted)] bg-[var(--cg-bg)] rounded">
                    {step + 1}
                  </div>
                  {([0, 1, 2, 3] as Lane[]).map((lane) => {
                    const note = edNotes.find(
                      (n) => n.lane === lane && Math.abs(n.time - time) < 0.03
                    );
                    return (
                      <button
                        key={lane}
                        type="button"
                        onClick={() => toggleEditorCell(step, lane)}
                        className="py-1 rounded border border-[var(--cg-border)] transition-colors cursor-pointer"
                        style={{
                          backgroundColor: note
                            ? note.kind === 'danger'
                              ? '#EF4444'
                              : LANE_COLORS[lane]
                            : 'transparent',
                          color: note ? '#090D16' : 'var(--cg-ink-muted)',
                        }}
                      >
                        {note ? (note.kind === 'danger' ? '☠' : note.kind === 'hold' ? '║' : LANE_ARROWS[lane]) : <Plus className="w-3 h-3 mx-auto opacity-30" />}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-2.5">
          {/* Tug-of-war Health Bar & Score */}
          <div className="px-3 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-pink-300 font-bold">Pontos: {score}</span>
              <span className="text-amber-300 font-bold">
                {judgment && `${judgment} · `}Combo: {combo}x (Max {maxCombo}x)
              </span>
              <span className="text-[var(--cg-ink-muted)]">{Math.round(progress * 100)}%</span>
            </div>
            <div className="relative h-3 rounded-full overflow-hidden bg-rose-500/80 border border-white/15">
              <div
                className="absolute right-0 top-0 bottom-0 bg-emerald-500 transition-all duration-100"
                style={{ width: `${health}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-xs select-none"
                style={{ left: `${100 - health}%` }}
              >
                {health < 25 ? '😰' : health > 75 ? '😎' : '🎤'}
              </div>
            </div>
          </div>

          {/* Stage: Opponent + Rhythm Canvas + Player */}
          <div
            className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[130px_1fr_130px] gap-2.5 items-center rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-2.5"
            style={{
              transform: `scale(${1 + beatBop * 0.008})`,
              transition: 'transform 60ms ease-out',
            }}
          >
            <div className="hidden md:flex justify-center">
              <CharacterAvatar
                name={selectedTrack.opponentName}
                color={selectedTrack.opponentColor}
                pose={opponentPose}
                bop={beatBop}
                side="left"
              />
            </div>

            <div className="relative flex flex-col items-center justify-center h-full">
              <canvas
                ref={canvasRef}
                width={320}
                height={360}
                className="w-full max-w-[340px] h-[340px] rounded-xl border border-white/10"
              />

              {/* Touch / Mouse Lane Buttons */}
              <div className="grid grid-cols-4 gap-1.5 w-full max-w-[340px] mt-1.5">
                {([0, 1, 2, 3] as Lane[]).map((lane) => (
                  <button
                    key={lane}
                    type="button"
                    onMouseDown={() => handleLanePress(lane)}
                    onMouseUp={() => handleLaneRelease(lane)}
                    onTouchStart={(e) => {
                      e.preventDefault();
                      handleLanePress(lane);
                    }}
                    onTouchEnd={() => handleLaneRelease(lane)}
                    className="py-1.5 rounded-lg font-bold text-xs border border-white/15 text-white cursor-pointer active:scale-95"
                    style={{ backgroundColor: `${LANE_COLORS[lane]}33` }}
                  >
                    {LANE_KEYS_LABEL[lane]}
                  </button>
                ))}
              </div>

              {!isPlaying && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 rounded-xl p-4 text-center gap-2">
                  {gameResult === 'win' && (
                    <div className="text-emerald-300 font-bold text-base">
                      🎉 Faixa Concluída! {score} pts
                    </div>
                  )}
                  {gameResult === 'lose' && (
                    <div className="text-rose-400 font-bold text-base">
                      💀 Sem Fôlego! Tente novamente
                    </div>
                  )}
                  <p className="text-xs text-zinc-300 max-w-[260px]">
                    Use <strong>← ↓ ↑ →</strong> ou <strong>D F J K</strong> no ritmo. Evite notas{' '}
                    <span className="text-rose-400 font-bold">☠</span>!
                  </p>
                  <button
                    type="button"
                    onClick={startGame}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold cursor-pointer"
                  >
                    {gameResult === 'none' ? (
                      <>
                        <Play className="w-4 h-4" /> Iniciar Batalha Musical
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-4 h-4" /> Jogar Novamente
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="hidden md:flex justify-center">
              <CharacterAvatar
                name="Você (MC)"
                color="#38BDF8"
                pose={playerPose}
                bop={beatBop}
                side="right"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
