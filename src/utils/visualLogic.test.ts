import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRestore3DFromGalleryItem,
  createMannequinInstance,
  deserializeScene3D,
  detectVisualFormatMode,
  findMoodBoardPath,
  pushVisualRecentFile,
  serializeScene3D,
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
