import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCustomElementOrder,
  buildGradientCss,
  reorderIdList,
  resolveBackgroundStyles,
  resolveElementMeta,
} from './customizationLogic';

test('resolveBackgroundStyles builds solid, gradient, and image styles cleanly', () => {
  const preset = resolveBackgroundStyles({ mode: 'preset' });
  assert.equal(preset.hasCustomLayer, false);

  const solid = resolveBackgroundStyles({ mode: 'solid', solidColor: '#121826' });
  assert.equal(solid.hasCustomLayer, true);
  assert.equal(solid.layerStyle.backgroundColor, '#121826');

  const grad = resolveBackgroundStyles({
    mode: 'gradient',
    gradientType: 'linear',
    gradientAngle: 90,
    gradientStops: ['#111111', '#223344'],
    dimPercent: 20,
  });
  assert.equal(grad.hasCustomLayer, true);
  assert.equal(grad.scrimOpacity, 0.2);
  assert.ok(String(grad.layerStyle.backgroundImage).includes('linear-gradient(90deg'));

  const img = resolveBackgroundStyles(
    { mode: 'image', sizeMode: 'repeat', blurPx: 8, dimPercent: 50 },
    'blob:https://example.org/abc'
  );
  assert.equal(img.hasCustomLayer, true);
  assert.equal(img.blurPx, 8);
  assert.equal(img.scrimOpacity, 0.5);
  assert.equal(img.layerStyle.backgroundRepeat, 'repeat');
});

test('buildGradientCss handles radial gradients safely', () => {
  const css = buildGradientCss({
    gradientType: 'radial',
    gradientStops: ['#101010', '#202030'],
  });
  assert.ok(css.startsWith('radial-gradient('));
});

test('reorderIdList and applyCustomElementOrder rearrange elements stably', () => {
  const reordered = reorderIdList(['visual', 'literario', 'musico', 'casual'], 'casual', 'literario');
  assert.deepEqual(reordered, ['visual', 'casual', 'literario', 'musico']);

  const items = [
    { id: 'visual', name: 'Visual' },
    { id: 'literario', name: 'Literário' },
    { id: 'musico', name: 'Músico' },
    { id: 'pontual', name: 'Pontual' },
  ];
  const ordered = applyCustomElementOrder(items, (x) => x.id, ['musico', 'visual']);
  assert.deepEqual(
    ordered.map((x) => x.id),
    ['musico', 'visual', 'literario', 'pontual']
  );
});

test('resolveElementMeta applies custom label, icon, colors, and preserves ariaTitle', () => {
  const meta = resolveElementMeta(
    'nav:visual',
    { label: 'Visual', icon: 'palette', description: 'Ferramentas visuais' },
    {
      'nav:visual': {
        label: 'Ateliê',
        icon: 'sparkles',
        bgColor: '#1a2030',
        textColor: '#f8fafc',
      },
    }
  );
  assert.equal(meta.label, 'Ateliê');
  assert.equal(meta.icon, 'sparkles');
  assert.equal(meta.ariaTitle, 'Ateliê — Ferramentas visuais');
  assert.equal(meta.style.backgroundColor, '#1a2030');
  assert.equal(meta.hidden, false);
});
