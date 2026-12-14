import { useRef, useState, type PointerEvent } from 'react';
import { FlipHorizontal2, Image as ImageIcon, X } from 'lucide-react';
import type { GalleryMediaItem } from '../../types/vault';
import { sanitizeAssetUrl } from '../../services/storageService';
import { AccessibleTooltip } from '../ui';

interface ReferenceImagePopupProps {
  open: boolean;
  onClose: () => void;
  galleryItems: GalleryMediaItem[];
}

export function ReferenceImagePopup({
  open,
  onClose,
  galleryItems,
}: ReferenceImagePopupProps) {
  const imageItems = galleryItems.filter((item) => item.kind === 'image' && item.thumbDataUrl);
  const [selectedId, setSelectedId] = useState<string | null>(imageItems[0]?.id ?? null);
  const [picking, setPicking] = useState(imageItems.length > 0 && !selectedId);
  const [pos, setPos] = useState({ x: 24, y: 24 });
  const [size, setSize] = useState({ w: 240, h: 240 });
  const [opacity, setOpacity] = useState(100);
  const [flipped, setFlipped] = useState(false);

  const dragRef = useRef<
    | { kind: 'move'; startX: number; startY: number; origX: number; origY: number }
    | { kind: 'resize'; startX: number; startY: number; origW: number; origH: number }
    | null
  >(null);

  if (!open) return null;

  const activeItem =
    imageItems.find((i) => i.id === selectedId) || imageItems[0] || null;

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const dr = dragRef.current;
    if (!dr) return;
    if (dr.kind === 'move') {
      setPos({
        x: Math.max(8, dr.origX + (e.clientX - dr.startX)),
        y: Math.max(8, dr.origY + (e.clientY - dr.startY)),
      });
    } else {
      setSize({
        w: Math.max(170, Math.min(520, dr.origW + (e.clientX - dr.startX))),
        h: Math.max(150, Math.min(520, dr.origH + (e.clientY - dr.startY))),
      });
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div
      style={{ left: pos.x, top: pos.y, width: size.w, height: size.h }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="absolute z-30 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-md shadow-2xl flex flex-col overflow-hidden select-none"
    >
      {/* Draggable Header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          dragRef.current = {
            kind: 'move',
            startX: e.clientX,
            startY: e.clientY,
            origX: pos.x,
            origY: pos.y,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        className="px-2.5 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)] flex items-center justify-between gap-1.5 cursor-grab active:cursor-grabbing shrink-0"
      >
        <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold text-[var(--cg-ink)]">
          <ImageIcon className="w-3.5 h-3.5 text-[var(--cg-accent)] shrink-0" />
          <span className="truncate">{activeItem?.name || 'Referência'}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <AccessibleTooltip content="Trocar imagem da Galeria" side="bottom">
            <button
              type="button"
              onClick={() => setPicking((v) => !v)}
              aria-label="Trocar imagem de referência"
              className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
                picking
                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent)]'
                  : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              Galeria
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Espelhar referência" side="bottom">
            <button
              type="button"
              onClick={() => setFlipped((v) => !v)}
              aria-label="Espelhar imagem de referência"
              className={`p-1 rounded transition-colors ${
                flipped
                  ? 'text-[var(--cg-accent)] bg-[var(--cg-accent-soft)]'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <FlipHorizontal2 className="w-3 h-3" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Fechar referência" side="bottom">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela de referência"
              className="p-1 rounded text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 relative bg-[#0A0E14] overflow-hidden">
        {picking || !activeItem ? (
          <div className="h-full overflow-y-auto p-2">
            {imageItems.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center text-[11px] text-[var(--cg-ink-muted)] px-3">
                Adicione imagens na Galeria para usar como referência.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {imageItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setPicking(false);
                    }}
                    className={`aspect-square rounded-lg overflow-hidden border transition-all ${
                      activeItem?.id === item.id
                        ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)]'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <img
                      src={sanitizeAssetUrl(item.thumbDataUrl || '')}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <img
            src={sanitizeAssetUrl(activeItem.thumbDataUrl || '')}
            alt={activeItem.name}
            draggable={false}
            style={{
              opacity: opacity / 100,
              transform: flipped ? 'scaleX(-1)' : undefined,
            }}
            className="w-full h-full object-contain pointer-events-none"
          />
        )}
      </div>

      {/* Footer Opacity + Resize Corner */}
      <div className="px-2.5 py-1 border-t border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center gap-2 shrink-0 relative">
        <span className="text-[10px] text-[var(--cg-ink-muted)]">Opacidade</span>
        <input
          type="range"
          min={20}
          max={100}
          value={opacity}
          onChange={(e) => setOpacity(Number(e.target.value))}
          aria-label="Opacidade da imagem de referência"
          className="flex-1 h-1 accent-[var(--cg-accent)]"
        />
        <span className="text-[10px] font-mono tabular-nums text-[var(--cg-ink-muted)] w-7 text-right">
          {opacity}%
        </span>
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            dragRef.current = {
              kind: 'resize',
              startX: e.clientX,
              startY: e.clientY,
              origW: size.w,
              origH: size.h,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          title="Redimensionar referência"
          className="w-3.5 h-3.5 cursor-nwse-resize flex items-end justify-end shrink-0"
        >
          <span className="block w-2 h-2 border-r-2 border-b-2 border-[var(--cg-ink-muted)]/70 rounded-br-sm" />
        </div>
      </div>
    </div>
  );
}
