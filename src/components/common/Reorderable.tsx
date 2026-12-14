import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, GripVertical, Move } from 'lucide-react';
import { useCustomization } from '../CustomizationProvider';
import { playUiSound } from '../../services/uiSoundService';

interface ReorderableItemProps {
  groupKey: string;
  itemId: string;
  orderedIds: string[];
  label?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Wraps any card, widget, or section block so it becomes freely draggable & reorderable
 * within its parent container (`groupKey`) whenever global Reorder Mode is active.
 * Renders cleanly with zero extra visual chrome when Reorder Mode is off.
 */
export function ReorderableItem({
  groupKey,
  itemId,
  orderedIds,
  label,
  className = '',
  children,
}: ReorderableItemProps) {
  const ctx = useCustomization();
  const [draggingOver, setDraggingOver] = useState(false);
  const reorderMode = Boolean(ctx?.reorderMode);

  if (!reorderMode || !ctx) {
    return <div className={className}>{children}</div>;
  }

  const index = orderedIds.indexOf(itemId);
  const canMovePrev = index > 0;
  const canMoveNext = index !== -1 && index < orderedIds.length - 1;

  return (
    <div
      data-reorder-group={groupKey}
      data-reorder-id={itemId}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData(
          'application/x-odira-reorder',
          JSON.stringify({ groupKey, itemId })
        );
        e.dataTransfer.setData('text/plain', `${groupKey}:${itemId}`);
      }}
      onDragOver={(e) => {
        const types = Array.from(e.dataTransfer.types || []);
        if (
          types.includes('application/x-odira-reorder') ||
          types.includes('text/plain')
        ) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (!draggingOver) setDraggingOver(true);
        }
      }}
      onDragLeave={() => {
        if (draggingOver) setDraggingOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingOver(false);
        let payload: { groupKey?: string; itemId?: string } | null = null;
        try {
          const raw = e.dataTransfer.getData('application/x-odira-reorder');
          if (raw) payload = JSON.parse(raw);
        } catch {
          payload = null;
        }
        if (!payload) {
          const fallback = e.dataTransfer.getData('text/plain');
          const sep = fallback.indexOf(':');
          if (sep > 0) {
            payload = {
              groupKey: fallback.slice(0, sep),
              itemId: fallback.slice(sep + 1),
            };
          }
        }
        if (
          payload &&
          payload.groupKey === groupKey &&
          payload.itemId &&
          payload.itemId !== itemId
        ) {
          playUiSound('switch');
          ctx.reorderGroup(groupKey, orderedIds, payload.itemId, itemId);
        }
      }}
      onDragEnd={() => setDraggingOver(false)}
      className={`relative group/reorder rounded-2xl transition-all cursor-grab active:cursor-grabbing ${
        draggingOver
          ? 'ring-2 ring-[var(--accent-primary)] scale-[1.01] shadow-lg'
          : 'ring-1 ring-dashed ring-[var(--accent-primary)]/55'
      } ${className}`}
    >
      {/* Floating compact reorder bar visible ONLY in Reorder Mode */}
      <div
        title={label ? `Reorganizar ${label}` : 'Reorganizar bloco'}
        className="absolute -top-2.5 right-2.5 z-20 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border border-[var(--accent-primary)]/55 bg-[var(--bg-surface-elevated)]/95 backdrop-blur-md shadow-md text-[10px] font-semibold text-[var(--text-primary)]"
        onClick={(e) => e.stopPropagation()}
      >
        <GripVertical className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
        <button
          type="button"
          disabled={!canMovePrev}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            playUiSound('click');
            ctx.moveItemInGroup(groupKey, orderedIds, itemId, 'prev');
          }}
          aria-label={`Mover ${label || 'item'} para trás`}
          className="p-0.5 rounded-full hover:bg-[var(--hover-tint)] disabled:opacity-30 cursor-pointer disabled:cursor-default"
        >
          <ArrowLeft className="w-3 h-3" />
        </button>
        <button
          type="button"
          disabled={!canMoveNext}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            playUiSound('click');
            ctx.moveItemInGroup(groupKey, orderedIds, itemId, 'next');
          }}
          aria-label={`Mover ${label || 'item'} para frente`}
          className="p-0.5 rounded-full hover:bg-[var(--hover-tint)] disabled:opacity-30 cursor-pointer disabled:cursor-default"
        >
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
      {children}
    </div>
  );
}

/**
 * Floating status bar shown while global Reorder Mode is active so the user always knows
 * they can drag elements freely and finish with one click.
 */
export function ReorderModeBanner() {
  const ctx = useCustomization();
  if (!ctx?.reorderMode) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border border-[var(--accent-primary)]/60 bg-[var(--bg-surface-elevated)]/95 backdrop-blur-md shadow-2xl text-xs text-[var(--text-primary)] odira-popover-enter max-w-[94vw]"
    >
      <Move className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
      <span className="font-medium truncate">
        Arraste ou use as setas para reorganizar os blocos
      </span>
      <button
        type="button"
        onClick={() => {
          playUiSound('toggle');
          ctx.setReorderMode(false);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 active:scale-[0.97] transition"
      >
        <Check className="w-3.5 h-3.5" />
        Concluir
      </button>
    </div>
  );
}
