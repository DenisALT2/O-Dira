import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRestore3DFromGalleryItem,
  clampMannequinJoint,
  createMannequinInstance,
  deserializeScene3D,
  detectVisualFormatMode,
  findMoodBoardPath,
  hexToHsv,
  hsvToHex,
  KRITA_BRUSH_PRESETS,
  pushVisualRecentFile,
  serializeScene3D,
  smoothStrokePoints,
  stabilizePoint,
} from './visualLogic';
import type { MoodBoard, Scene3DData } from '../types/vault';

test('detectVisualFormatMode separates raster vs vector formats strictly', () => {
  assert.equal(detectVisualFormatMode({ name: 'arte.png', mimeType: 'image/png' }), 'raster');
  assert.equal(detectVisualFormatMode({ name: 'foto.webp', mimeType: 'image/webp' }), 'raster');
  assert.equal(detectVisualFormatMode({ name: 'icone.svg', mimeType: 'image/svg+xml' }), 'vector');
  assert.equal(detectVisualFormatMode({ name: 'camada.svg' }), 'vector');
  assert.equal(detectVisualFormatMode({ hasVectorShapes: true }), 'vector');
});

test('Scene 3D serializes, deserializes and detects restorable gallery items', () => {
  const mannequin = createMannequinInstance('Referência A');
  const scene: Scene3DData = {
    id: 's3d_test',
    name: 'Cena Teste',
    bgColor: '#10141C',
    lightAzimuth: 45,
    lightElevation: 60,
    lightIntensity: 1.5,
    cameraPosition: [2, 2, 4],
    cameraTarget: [0, 1, 0],
    models: [mannequin],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const raw = serializeScene3D(scene);
  const restored = deserializeScene3D(raw);
  assert.ok(restored);
  assert.equal(restored.models.length, 1);
  assert.equal(restored.models[0].name, 'Referência A');
  assert.equal(canRestore3DFromGalleryItem({ scene3dData: restored }), true);
  assert.equal(canRestore3DFromGalleryItem({}), false);
});

test('findMoodBoardPath resolves nested Milanote board hierarchy', () => {
  const boards: MoodBoard[] = [
    { id: 'b1', name: 'Raiz', cards: [], connectors: [], strokes: [], updatedAt: '' },
    { id: 'b2', parentBoardId: 'b1', name: 'Subquadro', cards: [], connectors: [], strokes: [], updatedAt: '' },
    { id: 'b3', parentBoardId: 'b2', name: 'Detalhe', cards: [], connectors: [], strokes: [], updatedAt: '' },
  ];
  const path = findMoodBoardPath(boards, 'b3');
  assert.deepEqual(
    path.map((b) => b.id),
    ['b1', 'b2', 'b3']
  );
});

test('pushVisualRecentFile deduplicates and limits recent entries', () => {
  let list = pushVisualRecentFile([], { tool: 'novo', targetId: 'p1', title: 'Arte 1' });
  list = pushVisualRecentFile(list, { tool: 'moodboard', targetId: 'mb1', title: 'Quadro' });
  list = pushVisualRecentFile(list, { tool: 'novo', targetId: 'p1', title: 'Arte 1 Atualizada' });
  assert.equal(list.length, 2);
  assert.equal(list[0].title, 'Arte 1 Atualizada');
});

test('Krita brush presets, stabilizer, smoothing, HSV and 3D joint clamps work deterministically', () => {
  assert.ok(KRITA_BRUSH_PRESETS.length >= 8);
  const stab = stabilizePoint({ x: 0, y: 0 }, { x: 100, y: 50 }, 80);
  assert.ok(stab.x > 18 && stab.x < 22);
  assert.ok(stab.y > 9 && stab.y < 11);

  const smoothed = smoothStrokePoints(
    [
      { x: 0, y: 0 },
      { x: 50, y: 100 },
      { x: 100, y: 0 },
    ],
    1
  );
  assert.ok(smoothed.length > 3);

  const hex = hsvToHex(210, 0.8, 0.9);
  const roundTrip = hexToHsv(hex);
  assert.ok(Math.abs(roundTrip.h - 210) < 3);

  const clamped = clampMannequinJoint('leftElbow', [-5, 2, 2]);
  assert.equal(clamped[0], -2.55);
  assert.equal(clamped[1], 0.4);
});
