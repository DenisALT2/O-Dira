import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioWaveform, Camera, Film, Layers, Pause, Play, Plus, Trash2, Upload } from 'lucide-react';
import { AccessibleTooltip } from '../../components/ui';

export interface ParallaxLayer {
  id: string;
  name: string;
  zDepth: number; // -5 (far) to +5 (near)
  color: string;
  shape: 'horizon' | 'mountains' | 'city' | 'particles' | 'image';
  imageUrl?: string;
  opacity: number;
}

export type AudioVisualizerMode = 'off' | 'bars' | 'wave' | 'rings';

export interface FilmCraftViewProps {
  onNotify?: (msg: string) => void;
}

const DEFAULT_LAYERS: ParallaxLayer[] = [
  { id: 'l1', name: 'Céu Estrelado', zDepth: -4, color: '#1e1b4b', shape: 'horizon', opacity: 1 },
  { id: 'l2', name: 'Cordilheira Distante', zDepth: -2, color: '#312e81', shape: 'mountains', opacity: 0.9 },
  { id: 'l3', name: 'Silhueta Urbana', zDepth: 1, color: '#4f46e5', shape: 'city', opacity: 0.85 },
  { id: 'l4', name: 'Partículas 2.5D', zDepth: 3.5, color: '#38bdf8', shape: 'particles', opacity: 0.75 },
];

export function FilmCraftView({ onNotify }: FilmCraftViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [layers, setLayers] = useState<ParallaxLayer[]>(DEFAULT_LAYERS);
  const [camX, setCamX] = useState(0);
  const [camY, setCamY] = useState(0);
  const [camZoom, setCamZoom] = useState(1);
  const [autoPan, setAutoPan] = useState(true);
  const [vizMode, setVizMode] = useState<AudioVisualizerMode>('rings');
  const [vizColor, setVizColor] = useState('#38bdf8');
  const [audioActive, setAudioActive] = useState(false);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const loadedImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const handleLoadAudio = useCallback(
    async (file: File | null) => {
      if (!file) return;
      try {
        const url = URL.createObjectURL(file);
        const audio = new Audio(url);
        audio.crossOrigin = 'anonymous';
        audio.loop = true;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = audioCtxRef.current || new AudioCtx();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        src.connect(analyser);
        analyser.connect(ctx.destination);
        audioElRef.current?.pause();
        audioElRef.current = audio;
        analyserRef.current = analyser;
        await audio.play();
        setAudioActive(true);
        onNotify?.(`Trilha carregada no Cinemático 2.5D: ${file.name}`);
      } catch {
        onNotify?.('Falha ao carregar áudio no Cinemático 2.5D.');
      }
    },
    [onNotify]
  );

  // Render 2.5D Parallax Camera + Audio Reactive Vector Visualizer at 60 FPS
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const freqData = new Uint8Array(64);
    let rafId = 0;

    const draw = (timeMs: number) => {
      rafId = requestAnimationFrame(draw);
      const t = timeMs * 0.001;
      const w = canvas.width;
      const h = canvas.height;

      const effCamX = autoPan ? camX + Math.sin(t * 0.6) * 48 : camX;
      const effCamY = autoPan ? camY + Math.cos(t * 0.45) * 18 : camY;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#07090f';
      ctx.fillRect(0, 0, w, h);

      // Sort layers back-to-front by Z-depth
      const sorted = [...layers].sort((a, b) => a.zDepth - b.zDepth);
      for (const layer of sorted) {
        const parallaxFactor = 1 + layer.zDepth * 0.18;
        const dx = -effCamX * parallaxFactor;
        const dy = -effCamY * parallaxFactor;
        const scale = camZoom * (1 + Math.max(0, layer.zDepth) * 0.04);

        ctx.save();
        ctx.globalAlpha = layer.opacity;
        ctx.translate(w / 2 + dx, h / 2 + dy);
        ctx.scale(scale, scale);
        ctx.translate(-w / 2, -h / 2);

        if (layer.shape === 'horizon') {
          const grad = ctx.createLinearGradient(0, 0, 0, h);
          grad.addColorStop(0, '#090b14');
          grad.addColorStop(1, layer.color);
          ctx.fillStyle = grad;
          ctx.fillRect(-120, -80, w + 240, h + 160);
        } else if (layer.shape === 'mountains') {
          ctx.fillStyle = layer.color;
          ctx.beginPath();
          ctx.moveTo(-120, h + 60);
          for (let x = -120; x <= w + 160; x += 90) {
            const peak = h * 0.52 + Math.sin(x * 0.015) * 48;
            ctx.lineTo(x, peak);
          }
          ctx.lineTo(w + 160, h + 60);
          ctx.closePath();
          ctx.fill();
        } else if (layer.shape === 'city') {
          ctx.fillStyle = layer.color;
          for (let x = -100; x < w + 120; x += 44) {
            const bh = 60 + ((Math.abs(x * 13) % 90));
            ctx.fillRect(x, h - bh, 34, bh + 60);
          }
        } else if (layer.shape === 'particles') {
          ctx.fillStyle = layer.color;
          for (let i = 0; i < 28; i++) {
            const px = ((i * 97 + t * 22) % (w + 120)) - 60;
            const py = ((i * 53) % h);
            ctx.beginPath();
            ctx.arc(px, py, 2 + (i % 3), 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (layer.shape === 'image' && layer.imageUrl) {
          let img = loadedImagesRef.current.get(layer.imageUrl);
          if (!img) {
            img = new Image();
            img.src = layer.imageUrl;
            loadedImagesRef.current.set(layer.imageUrl, img);
          }
          if (img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, 0, 0, w, h);
          }
        }
        ctx.restore();
      }

      // Vector Audio Reactive Spectrum (AnalyserNode or procedural demo wave)
      if (vizMode !== 'off') {
        if (analyserRef.current && audioActive) {
          analyserRef.current.getByteFrequencyData(freqData);
        } else {
          for (let i = 0; i < freqData.length; i++) {
            freqData[i] = Math.round(
              70 + Math.sin(t * 3.5 + i * 0.35) * 45 + Math.cos(t * 2.1 - i * 0.2) * 30
            );
          }
        }

        ctx.save();
        ctx.strokeStyle = vizColor;
        ctx.fillStyle = vizColor;
        ctx.lineWidth = 2.2;

        if (vizMode === 'bars') {
          const barW = w / freqData.length;
          for (let i = 0; i < freqData.length; i++) {
            const bh = (freqData[i] / 255) * (h * 0.42);
            ctx.globalAlpha = 0.8;
            ctx.fillRect(i * barW + 1, h - bh - 12, Math.max(2, barW - 3), bh);
          }
        } else if (vizMode === 'wave') {
          ctx.beginPath();
          for (let i = 0; i < freqData.length; i++) {
            const x = (i / (freqData.length - 1)) * w;
            const y = h * 0.5 + ((freqData[i] - 128) / 128) * (h * 0.28);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        } else if (vizMode === 'rings') {
          const cx = w / 2;
          const cy = h / 2;
          const baseR = Math.min(w, h) * 0.18;
          ctx.beginPath();
          for (let i = 0; i <= freqData.length; i++) {
            const idx = i % freqData.length;
            const ang = (idx / freqData.length) * Math.PI * 2;
            const r = baseR + (freqData[idx] / 255) * 72;
            const x = cx + Math.cos(ang) * r;
            const y = cy + Math.sin(ang) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [layers, camX, camY, camZoom, autoPan, vizMode, vizColor, audioActive]);

  return (
    <div className="h-full flex flex-col bg-transparent text-[var(--cg-ink)] overflow-hidden">
      <div className="h-11 sm:h-12 shrink-0 px-2.5 sm:px-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar text-[11px]">
        <div className="flex items-center gap-2">
          <Film className="w-4 h-4 text-[var(--cg-accent)]" />
          <span className="font-semibold">Cinemático 2.5D Parallax & Espectro</span>
          <button
            type="button"
            onClick={() => setAutoPan((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
              autoPan
                ? 'bg-[var(--cg-accent)]/20 border-[var(--cg-accent)] text-[var(--cg-accent)]'
                : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
            }`}
          >
            {autoPan ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />} Auto-Câmera
          </button>
        </div>

        <div className="flex items-center gap-2">
          <AccessibleTooltip content="Carregar trilha de áudio para reatividade em tempo real" side="bottom">
            <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--cg-accent)] text-[var(--accent-contrast)] font-semibold cursor-pointer">
              <Upload className="w-3 h-3" /> Áudio
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => void handleLoadAudio(e.target.files?.[0] || null)}
              />
            </label>
          </AccessibleTooltip>

          <select
            value={vizMode}
            onChange={(e) => setVizMode(e.target.value as AudioVisualizerMode)}
            aria-label="Modo de espectro de áudio"
            className="px-2 py-0.5 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px]"
          >
            <option value="rings">Anéis Vetoriais</option>
            <option value="bars">Barras Espectro</option>
            <option value="wave">Onda Sonora</option>
            <option value="off">Sem Espectro</option>
          </select>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
        <div className="min-h-[220px] sm:min-h-[280px] flex-1 min-w-0 flex items-center justify-center p-2.5 sm:p-4 bg-black/40">
          <canvas
            ref={canvasRef}
            width={800}
            height={450}
            className="max-w-full max-h-[240px] sm:max-h-full rounded-xl border border-[var(--cg-border)] shadow-2xl"
          />
        </div>

        <aside className="w-full lg:w-64 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--cg-border)] bg-[var(--cg-surface)] p-3 lg:overflow-y-auto space-y-3 text-xs">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-[var(--cg-ink-muted)]">
              <Camera className="w-3 h-3" /> Câmera 2.5D
            </div>
            <label className="block">
              <span className="text-[10px] text-[var(--cg-ink-muted)]">Pan X ({camX})</span>
              <input
                type="range"
                min={-120}
                max={120}
                value={camX}
                onChange={(e) => setCamX(Number(e.target.value))}
                className="w-full accent-[var(--cg-accent)]"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-[var(--cg-ink-muted)]">Pan Y ({camY})</span>
              <input
                type="range"
                min={-80}
                max={80}
                value={camY}
                onChange={(e) => setCamY(Number(e.target.value))}
                className="w-full accent-[var(--cg-accent)]"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-[var(--cg-ink-muted)]">Zoom ({camZoom.toFixed(2)}x)</span>
              <input
                type="range"
                min={0.8}
                max={1.6}
                step={0.05}
                value={camZoom}
                onChange={(e) => setCamZoom(Number(e.target.value))}
                className="w-full accent-[var(--cg-accent)]"
              />
            </label>
          </div>

          <div className="space-y-2 border-t border-[var(--cg-border)] pt-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-[var(--cg-ink-muted)]">
                <Layers className="w-3 h-3" /> Camadas Z-Depth
              </span>
              <button
                type="button"
                onClick={() =>
                  setLayers((p) => [
                    ...p,
                    {
                      id: `l_${Date.now().toString(36)}`,
                      name: `Camada ${p.length + 1}`,
                      zDepth: 2,
                      color: '#a855f7',
                      shape: 'particles',
                      opacity: 0.8,
                    },
                  ])
                }
                className="text-[10px] text-[var(--cg-accent)] hover:underline inline-flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>

            {layers.map((layer, idx) => (
              <div
                key={layer.id}
                className="p-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[11px] truncate">{layer.name}</span>
                  <button
                    type="button"
                    onClick={() => setLayers((p) => p.filter((x) => x.id !== layer.id))}
                    aria-label="Remover camada"
                    className="text-[var(--cg-ink-muted)] hover:text-rose-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-[var(--cg-ink-muted)]">
                  <span>Z: {layer.zDepth.toFixed(1)}</span>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={0.5}
                    value={layer.zDepth}
                    onChange={(e) => {
                      const next = [...layers];
                      next[idx] = { ...layer, zDepth: Number(e.target.value) };
                      setLayers(next);
                    }}
                    className="flex-1 accent-[var(--cg-accent)]"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1 border-t border-[var(--cg-border)] pt-2">
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-[var(--cg-ink-muted)]">
              <AudioWaveform className="w-3 h-3" /> Cor do Espectro
            </span>
            <input
              type="color"
              value={vizColor}
              onChange={(e) => setVizColor(e.target.value)}
              className="w-full h-7 rounded cursor-pointer bg-transparent"
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
