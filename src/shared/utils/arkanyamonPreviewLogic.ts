/**
 * Pure state transitions for Arkanyamon's PC card preview panel.
 *
 * Rules:
 * - Initially empty (`null`) until the user hovers or selects a fighter.
 * - Hovering a fighter switches the displayed preview immediately.
 * - Leaving hover (`isHovering === false`) keeps the last displayed fighter visible
 *   so the card never vanishes or snaps away when moving the cursor off a tile.
 * - Only hovering another fighter (or deleting/clearing) changes the displayed card.
 */

export function applyFighterHover(
  currentPreviewId: string | null,
  cardId: string,
  isHovering: boolean
): string | null {
  if (!isHovering) return currentPreviewId;
  return cardId;
}

export function resolveInspectedCardId(
  previewCardId: string | null,
  selectedCardId: string | null,
  validCardIds: ReadonlySet<string>
): string | null {
  if (previewCardId && validCardIds.has(previewCardId)) {
    return previewCardId;
  }
  if (selectedCardId && validCardIds.has(selectedCardId)) {
    return selectedCardId;
  }
  return null;
}
