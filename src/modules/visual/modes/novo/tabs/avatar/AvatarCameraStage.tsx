import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';
import { Film, PenTool, RotateCcw, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import type { CharacterAvatarConfig, CharacterViewAngle } from '../../../../../../core/types/vault';
import { CHARACTER_VIEW_ANGLES, countAngleOverrides } from '../../../../../../shared/utils/avatarAngleEngine';
import { AvatarSvg, type AvatarSculptInteractive } from './AvatarSvg';
import { useCustomization } from '../../../../../../core/contexts/CustomizationProvider';

export type CameraFocusRegion = 'corpo' | 'cabeca' | 'torso' | 'maos' | 'pernas';

interface ViewBoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const FOCUS_PRESETS: Record<CameraFocusRegion, { label: string; box: ViewBoxRect }> = {
  corpo: { label: 'Corpo Inteiro', box: { x: 0, y: 0, w: 320, h: 640 } },
  cabeca: { label: 'Cabeça', box: { x: 64, y: 12, w: 192, h: 192 } },
  torso: { label: 'Torso', box: { x: 42, y: 142, w: 236, h: 210 } },
  maos: { label: 'Mãos', box: { x: 24, y: 225, w: 272, h: 185 } },
  pernas: { label: 'Pernas/Pés', box: { x: 42, y: 312, w: 236, h: 320 } },
};

export interface AvatarCameraStageProps {
  config: CharacterAvatarConfig;
  name?: string;
  activeAngle: CharacterViewAngle;
  onChangeAngle: (angle: CharacterViewAngle) => void;
  onResetAngleOverrides: (angle: CharacterViewAngle) => void;
  svgRef?: React.Ref<SVGSVGElement>;
  sculptInteractive?: AvatarSculptInteractive;
  onSendToStudio?: (target: 'pixel_anim' | 'vector' | 'video' | 'rig_json') => void;
}

export function AvatarCameraStage({
  config,
  name,
  activeAngle,
  onChangeAngle,
  onResetAngleOverrides,
  svgRef,
  sculptInteractive,
  onSendToStudio,
}: AvatarCameraStageProps) {
  const [focus, setFocus] = useState<CameraFocusRegion>('corpo');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [sendMenuOpen, setSendMenuOpen] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origPan: { x: number; y: number } } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const baseBox = FOCUS_PRESETS[focus].box;
  const effW = baseBox.w / zoom;
  const effH = baseBox.h / zoom;
  const vbX = baseBox.x + (baseBox.w - effW) / 2 - pan.x;
  const vbY = baseBox.y + (baseBox.h - effH) / 2 - pan.y;
  const viewBoxStr = `${vbX.toFixed(2)} ${vbY.toFixed(2)} ${effW.toFixed(2)} ${effH.toFixed(2)}`;

  const handleSelectFocus = useCallback((region: CameraFocusRegion) => {
    setFocus(region);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const custom = useCustomization();
  const avatarZoomSens = Math.max(0.5, Math.min(2.0, Number(custom?.settings.visual?.avatarZoomSensitivity ?? 1)));

  const handleWheel = useCallback((e: ReactWheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const step = 1 + 0.12 * avatarZoomSens;
    const factor = e.deltaY < 0 ? step : 1 / step;
    setZoom((z) => Math.max(0.65, Math.min(4.2, Number((z * factor).toFixed(3)))));
  }, [avatarZoomSens]);

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      // Allow sculpt drags on SVG paths when sculpt mode is enabled (unless middle-button)
      if (sculptInteractive?.enabled && e.button === 0 && (e.target as Element)?.closest('[data-sculpt-part]')) {
        return;
      }
      if (e.button !== 0 && e.button !== 1) return;
      dragRef.current = { startX: e.clientX, startY: e.clientY, origPan: { ...pan } };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [pan, sculptInteractive?.enabled]
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!dragRef.current || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const scaleX = effW / Math.max(1, rect.width);
      const scaleY = effH / Math.max(1, rect.height);
      const dx = (e.clientX - dragRef.current.startX) * scaleX;
      const dy = (e.clientY - dragRef.current.startY) * scaleY;
      setPan({
        x: Math.max(-180, Math.min(180, dragRef.current.origPan.x + dx)),
        y: Math.max(-280, Math.min(280, dragRef.current.origPan.y + dy)),
      });
    },
    [effH, effW]
  );

  const handlePointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    }
  }, []);

  useEffect(() => {
    if (!sendMenuOpen) return;
    const onDocClick = () => setSendMenuOpen(false);
    window.addEventListener('click', onDocClick);
    return () => window.removeEventListener('click', onDocClick);
  }, [sendMenuOpen]);

  const overrideCount = countAngleOverrides(config, activeAngle);

  return (
    <div className="relative flex flex-col w-full h-full min-h-[360px] select-none">
      {/* Top 360° Angle Bar & Animation Studio Bridge */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-2 border-b border-[var(--cg-border)]/60 bg-[var(--cg-surface)]/80 backdrop-blur-xs">
        <div className="flex items-center gap-1 flex-wrap" role="tablist" aria-label="Ângulos 360 graus">
          {CHARACTER_VIEW_ANGLES.map((ang) => {
            const isSel = activeAngle === ang.id;
            const ovCount = countAngleOverrides(config, ang.id);
            return (
              <button
                key={ang.id}
                type="button"
                role="tab"
                aria-selected={isSel}
                title={ang.description}
                onClick={() => onChangeAngle(ang.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                  isSel
                    ? 'bg-[#EF4444] text-white shadow-xs'
                    : 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                <span>{ang.shortLabel}</span>
                {ovCount > 0 && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${isSel ? 'bg-white' : 'bg-amber-400'}`}
                    title={`${ovCount} ajuste(s) local(is)`}
                  />
                )}
              </button>
            );
          })}
          {activeAngle !== 'frente' && overrideCount > 0 && (
            <button
              type="button"
              onClick={() => onResetAngleOverrides(activeAngle)}
              title="Limpar ajustes locais deste ângulo e herdar 100% da visão frontal"
              className="ml-1 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium text-amber-300 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Herdar da Frente ({overrideCount})</span>
            </button>
          )}
        </div>

        {onSendToStudio && (
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setSendMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[#EF4444]/60 transition cursor-pointer"
            >
              <Film className="w-3.5 h-3.5 text-[#EF4444]" />
              <span>Enviar para Estúdio</span>
            </button>
            {sendMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-52 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-xl p-1.5 z-40 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSendMenuOpen(false);
                    onSendToStudio('pixel_anim');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#EF4444]" />
                  <span>Animação 2D (Timeline)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSendMenuOpen(false);
                    onSendToStudio('vector');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition cursor-pointer"
                >
                  <PenTool className="w-3.5 h-3.5 text-sky-400" />
                  <span>Estúdio Vetorial (SVG)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSendMenuOpen(false);
                    onSendToStudio('video');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5 text-pink-400" />
                  <span>Estúdio de Vídeo / VFX</span>
                </button>
                <div className="my-1 border-t border-[var(--cg-border)]/60" />
                <button
                  type="button"
                  onClick={() => {
                    setSendMenuOpen(false);
                    onSendToStudio('rig_json');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] text-left text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition cursor-pointer"
                >
                  <span>Baixar Rig 2D (SVG + Pivôs)</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Interactive Zoom / Pan SVG Stage */}
      <div
        ref={stageRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing bg-[radial-gradient(circle_at_50%_42%,rgba(255,255,255,0.03),transparent_72%)]"
      >
        <AvatarSvg
          svgRef={svgRef}
          config={config}
          name={name}
          cropMode="full"
          angleOverride={activeAngle}
          viewBoxOverride={viewBoxStr}
          sculptInteractive={sculptInteractive}
          className="w-full h-full max-w-full max-h-full transition-[viewBox] duration-150"
        />

        {/* Subtle Zoom Indicator */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-lg bg-black/45 backdrop-blur-xs border border-white/10 px-1.5 py-1 text-[10px] font-mono text-white/80">
          <button
            type="button"
            aria-label="Afastar câmera"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z * 0.85).toFixed(2))))}
            className="p-0.5 hover:text-white cursor-pointer"
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <span className="min-w-[34px] text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            aria-label="Aproximar câmera"
            onClick={() => setZoom((z) => Math.min(4.2, Number((z * 1.15).toFixed(2))))}
            className="p-0.5 hover:text-white cursor-pointer"
          >
            <ZoomIn className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Bottom Quick Region Focus Bar */}
      <div className="flex items-center justify-center gap-1 px-2 py-2 border-t border-[var(--cg-border)]/60 bg-[var(--cg-surface)]/80 backdrop-blur-xs flex-wrap">
        {(Object.keys(FOCUS_PRESETS) as CameraFocusRegion[]).map((region) => {
          const active = focus === region;
          return (
            <button
              key={region}
              type="button"
              onClick={() => handleSelectFocus(region)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--cg-ink)] text-[var(--cg-surface)]'
                  : 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              {FOCUS_PRESETS[region].label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
