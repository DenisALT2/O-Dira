import type { ReactNode } from 'react';

interface ReorderableItemProps {
  groupKey: string;
  itemId: string;
  orderedIds: string[];
  label?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Pass-through layout wrapper (interface edit/reorder mode has been removed).
 */
export function ReorderableItem({
  className = '',
  children,
}: ReorderableItemProps) {
  return <div className={className}>{children}</div>;
}

export function ReorderModeBanner() {
  return null;
}
