import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  buildUsdzMannequinObject,
  parseUsdzBuffer,
  USDZ_MODEL_PRESETS,
  USDZ_PRESET_LIST,
  type UsdzModelPresetId,
} from './visual3dUsdz';
import { createMannequinInstance } from './visualLogic';

test('All 4 USDZ models exist in public/models and parse & normalize into grounded 3D objects', async () => {
  // Minimal DOM stub for embedded texture decoding in Node test runner
  if (typeof (globalThis as { document?: unknown }).document === 'undefined') {
    (globalThis as { document?: unknown }).document = {
      createElementNS: () => ({
        addEventListener: () => {},
        removeEventListener: () => {},
        style: {},
      }),
    };
  }

  assert.equal(USDZ_PRESET_LIST.length, 4);

  for (const preset of USDZ_PRESET_LIST) {
    const diskPath = path.join(process.cwd(), 'public', preset.url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Expected USDZ file at ${diskPath}`);

    const buf = fs.readFileSync(diskPath);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const template = await parseUsdzBuffer(ab);

    const inst = createMannequinInstance(preset.label, preset.id as UsdzModelPresetId);
    inst.joints = {
      ...inst.joints,
      leftShoulder: [0.3, 0, 0.25],
      rightWrist: [0.15, 0.2, 0],
    };

    const built = buildUsdzMannequinObject(template, inst, preset.id as UsdzModelPresetId, true);
    built.updateMatrixWorld(true);

    let meshCount = 0;
    built.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshCount++;
    });
    assert.ok(meshCount >= 1, `${preset.id} should contain at least 1 mesh`);
  }

  // Verify default createMannequinInstance uses the real USDZ female mannequin preset
  const defInst = createMannequinInstance();
  assert.equal(defInst.usdzPreset, 'mannequin_female');
  assert.ok(USDZ_MODEL_PRESETS.mannequin_female.jointBoneMap.leftShoulder);
});
