import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Brush,
  Clock,
  Eraser,
  MessageCircle,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  Users,
} from 'lucide-react';
import { AccessibleTooltip } from '../../../../shared/ui';
import { generateAiText, useAiAvailability } from '../../../../services/aiService';

export interface GarticGamePanelProps {
  wins: number;
  onWin: (word: string) => void;
  onInviteFriend?: () => void;
  onNotify?: (msg: string) => void;
}

type CategoryId = 'Fantasia' | 'Criaturas' | 'Objetos' | 'Universo O-DIRÃ';
type PlayMode = 'solo_ai' | 'friends';

const WORD_BANK: Record<CategoryId, string[]> = {
  Fantasia: ['Espada', 'Castelo', 'Poção', 'Grimório', 'Coroa', 'Portal', 'Cajado'],
  Criaturas: ['Dragão', 'Fênix', 'Coruja', 'Golem', 'Unicórnio', 'Lobo', 'Polvo'],
  Objetos: ['Relógio', 'Bússola', 'Lanterna', 'Chave', 'Violão', 'Telescópio', 'Âncora'],
  'Universo O-DIRÃ': ['Cristal', 'Caldeirão', 'Estrela', 'Máscara', 'Planeta', 'Microfone', 'Escudo'],
};

const PALETTE = [
  '#FFFFFF',
  '#0F172A',
  '#EF4444',
  '#F97316',
  '#EAB308',
  '#22C55E',
  '#38BDF8',
  '#6366F1',
  '#A855F7',
  '#EC4899',
];

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function GarticGamePanel({
  wins,
  onWin,
  onInviteFriend,
  onNotify,
}: GarticGamePanelProps) {
  const { available: aiAvailable } = useAiAvailability();
  const [playMode, setPlayMode] = useState<PlayMode>(aiAvailable ? 'solo_ai' : 'friends');
  const [category, setCategory] = useState<CategoryId>('Fantasia');
  const [secretWord, setSecretWord] = useState<string>(WORD_BANK.Fantasia[0]);
  const [roundActive, setRoundActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState(45);
  const [roundResult, setRoundResult] = useState<'none' | 'won' | 'timeout'>('none');

  // Drawing tools
  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [color, setColor] = useState('#FFFFFF');
  const [brushSize, setBrushSize] = useState(5);

  // Guesses feed
  const [guesses, setGuesses] = useState<Array<{ id: string; author: string; text: string; hit?: boolean }>>([]);
  const [friendGuess, setFriendGuess] = useState('');
  const [aiThinking, setAiThinking] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasDrawnRef = useRef(false);
  const historyRef = useRef<ImageData[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playChime = useCallback((freq: number, dur = 0.14) => {
    try {
      if (!audioCtxRef.current) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // ignore
    }
  }, []);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0B1120';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
    hasDrawnRef.current = false;
  }, []);

  useEffect(() => {
    clearCanvas();
  }, [clearCanvas]);

  const startRound = useCallback(
    (cat: CategoryId = category) => {
      const pool = WORD_BANK[cat];
      const word = pool[Math.floor(Math.random() * pool.length)];
      setSecretWord(word);
      setTimeLeft(45);
      setRoundResult('none');
      setGuesses([]);
      setRoundActive(true);
      clearCanvas();
      playChime(523.25, 0.1);
    },
    [category, clearCanvas, playChime]
  );

  // Countdown timer
  useEffect(() => {
    if (!roundActive) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setRoundActive(false);
          setRoundResult('timeout');
          playChime(220, 0.25);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playChime, roundActive]);

  const checkGuessHit = useCallback(
    (author: string, text: string) => {
      const normGuess = normalizeText(text);
      const normWord = normalizeText(secretWord);
      const hit = normGuess.includes(normWord) && normWord.length > 0;
      setGuesses((prev) => [
        { id: `${Date.now()}-${Math.random()}`, author, text, hit },
        ...prev.slice(0, 14),
      ]);
      if (hit) {
        setRoundActive(false);
        setRoundResult('won');
        playChime(784, 0.25);
        onWin(secretWord);
        onNotify?.(`${author} acertou o desenho: "${secretWord}"!`);
      }
    },
    [onNotify, onWin, playChime, secretWord]
  );

  const askAiToGuess = useCallback(async () => {
    if (!aiAvailable || !roundActive || aiThinking || !hasDrawnRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setAiThinking(true);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
      const res = await generateAiText({
        prompt: `Você está jogando Gartic (desenho e adivinhação). Categoria: ${category}. Olhe o desenho na imagem e dê APENAS 1 palpite curto em português (1 a 3 palavras, sem pontuação extra).`,
        imageBase64: base64,
        imageMimeType: 'image/png',
        temperature: 0.4,
        maxOutputTokens: 24,
      });
      const guess = res.text.trim();
      if (guess) {
        checkGuessHit('IA (Gemini)', guess);
      }
    } catch {
      // ignore transient AI errors
    } finally {
      setAiThinking(false);
    }
  }, [aiAvailable, aiThinking, category, checkGuessHit, roundActive]);

  // Periodic AI guessing in Solo vs AI mode
  useEffect(() => {
    if (!roundActive || playMode !== 'solo_ai' || !aiAvailable) return;
    const id = window.setInterval(() => {
      void askAiToGuess();
    }, 7000);
    return () => window.clearInterval(id);
  }, [aiAvailable, askAiToGuess, playMode, roundActive]);

  // Pointer drawing handlers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!roundActive) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    hasDrawnRef.current = true;
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = tool === 'eraser' ? '#0B1120' : color;
    ctx.lineWidth = tool === 'eraser' ? brushSize * 3 : brushSize;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !roundActive) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (historyRef.current.length > 20) historyRef.current.shift();
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length <= 1) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    ctx.putImageData(prev, 0, 0);
  };

  const handleSubmitFriendGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendGuess.trim() || !roundActive) return;
    checkGuessHit('Amigo', friendGuess.trim());
    setFriendGuess('');
  };

  return (
    <div className="h-full flex flex-col gap-2.5 p-3 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]">
        <div className="flex items-center gap-2 flex-wrap">
          <Brush className="w-4 h-4 text-sky-400" />
          <span className="text-sm font-bold text-[var(--cg-ink)]">Gartic · Desenho &amp; Adivinhação</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CategoryId)}
            aria-label="Categoria"
            className="text-xs px-2 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)]"
          >
            {(Object.keys(WORD_BANK) as CategoryId[]).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setPlayMode('solo_ai')}
            disabled={!aiAvailable}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-45 ${
              playMode === 'solo_ai'
                ? 'border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-200'
                : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Solo vs IA
          </button>
          <button
            type="button"
            onClick={() => setPlayMode('friends')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
              playMode === 'friends'
                ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Modo Amigos
          </button>
          <span className="text-xs font-mono px-2 py-1 rounded-lg bg-[var(--cg-bg)] text-amber-300">
            Vitórias: {wins}
          </span>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-2.5">
        {/* Canvas Area */}
        <div className="flex flex-col gap-2 p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]">
          {/* Word & Timer Bar */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)]">
            <div className="text-xs text-[var(--cg-ink)]">
              Palavra Secreta:{' '}
              <strong className="text-amber-300 text-sm">
                {roundActive || roundResult !== 'none' ? secretWord : '???'}
              </strong>
            </div>
            <div className="inline-flex items-center gap-1 text-xs font-mono font-bold text-sky-300">
              <Clock className="w-3.5 h-3.5" /> {timeLeft}s
            </div>
          </div>

          <div className="relative flex-1 min-h-[260px] flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={560}
              height={340}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full h-full max-h-[340px] rounded-xl border border-white/10 bg-[#0B1120] touch-none cursor-crosshair"
            />

            {!roundActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 rounded-xl p-4 text-center gap-2">
                {roundResult === 'won' && (
                  <div className="text-emerald-400 font-bold text-base">
                    🎉 Desenho Adivinhado! ({secretWord})
                  </div>
                )}
                {roundResult === 'timeout' && (
                  <div className="text-amber-300 font-bold text-base">
                    ⏱️ Tempo Esgotado! A palavra era: {secretWord}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => startRound(category)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  {roundResult === 'none' ? (
                    <>
                      <Play className="w-4 h-4" /> Iniciar Rodada (45s)
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4" /> Nova Palavra
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Drawing Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1 flex-wrap">
              {PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setTool('brush');
                    setColor(c);
                  }}
                  aria-label={`Cor ${c}`}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    tool === 'brush' && color === c ? 'ring-2 ring-white scale-110' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="range"
                min={2}
                max={16}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                aria-label="Espessura do pincel"
                className="w-16 accent-sky-400"
              />
              <AccessibleTooltip content="Borracha" side="top">
                <button
                  type="button"
                  onClick={() => setTool((t) => (t === 'eraser' ? 'brush' : 'eraser'))}
                  className={`p-1.5 rounded-lg border cursor-pointer ${
                    tool === 'eraser'
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
                  }`}
                  aria-label="Borracha"
                >
                  <Eraser className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>
              <AccessibleTooltip content="Desfazer traço" side="top">
                <button
                  type="button"
                  onClick={handleUndo}
                  className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
                  aria-label="Desfazer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>
              <AccessibleTooltip content="Limpar tela" side="top">
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  aria-label="Limpar tela"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>
            </div>
          </div>
        </div>

        {/* Guesses & Actions Panel */}
        <div className="flex flex-col gap-2 p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--cg-ink)]">Palpites ao Vivo</span>
            {playMode === 'solo_ai' && aiAvailable && (
              <button
                type="button"
                disabled={!roundActive || aiThinking}
                onClick={() => void askAiToGuess()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-45 text-white text-[11px] font-semibold cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                {aiThinking ? 'Vendo...' : 'Palpite IA'}
              </button>
            )}
            {playMode === 'friends' && onInviteFriend && (
              <button
                type="button"
                onClick={onInviteFriend}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold cursor-pointer"
              >
                <MessageCircle className="w-3 h-3" /> Chamar Chat
              </button>
            )}
          </div>

          <div className="flex-1 min-h-[140px] overflow-y-auto space-y-1.5 p-2 rounded-lg bg-[var(--cg-bg)]">
            {guesses.length === 0 ? (
              <p className="text-[11px] text-[var(--cg-ink-muted)] text-center mt-6">
                {playMode === 'solo_ai'
                  ? 'Desenhe na tela para a IA tentar adivinhar!'
                  : 'Envie palpites abaixo ou convide amigos no Chat Global.'}
              </p>
            ) : (
              guesses.map((g) => (
                <div
                  key={g.id}
                  className={`px-2 py-1 rounded-md text-xs ${
                    g.hit
                      ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold'
                      : 'bg-[var(--cg-surface)] text-[var(--cg-ink)]'
                  }`}
                >
                  <span className="text-[10px] text-[var(--cg-ink-muted)] mr-1">{g.author}:</span>
                  <span>{g.text}</span>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSubmitFriendGuess} className="flex items-center gap-1.5">
            <input
              type="text"
              value={friendGuess}
              onChange={(e) => setFriendGuess(e.target.value)}
              disabled={!roundActive}
              placeholder="Digitar palpite..."
              className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)] disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!roundActive || !friendGuess.trim()}
              className="p-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white cursor-pointer"
              aria-label="Enviar palpite"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
