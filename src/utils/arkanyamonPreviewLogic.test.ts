import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { applyFighterHover, resolveInspectedCardId } from './arkanyamonPreviewLogic';

describe('arkanyamonPreviewLogic', () => {
  it('starts empty before any hover or selection', () => {
    const ids = new Set(['c1', 'c2']);
    assert.equal(resolveInspectedCardId(null, null, ids), null);
  });

  it('switches to a fighter on hover and keeps it visible when mouse leaves', () => {
    let preview: string | null = null;
    preview = applyFighterHover(preview, 'c1', true);
    assert.equal(preview, 'c1');

    // Leaving c1 must NOT clear the preview
    preview = applyFighterHover(preview, 'c1', false);
    assert.equal(preview, 'c1');

    // Hovering c2 switches immediately to c2
    preview = applyFighterHover(preview, 'c2', true);
    assert.equal(preview, 'c2');

    // Leaving c2 keeps c2 visible
    preview = applyFighterHover(preview, 'c2', false);
    assert.equal(preview, 'c2');
  });

  it('prefers the hovered fighter even when another fighter was previously clicked', () => {
    const ids = new Set(['c1', 'c2']);
    assert.equal(resolveInspectedCardId('c2', 'c1', ids), 'c2');
  });

  it('returns null when the previewed card no longer exists', () => {
    const ids = new Set(['c2']);
    assert.equal(resolveInspectedCardId('c1', null, ids), null);
  });
});
