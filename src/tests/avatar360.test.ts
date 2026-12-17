import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countAngleOverrides,
  patchAvatarForAngle,
  resetAngleOverrides,
  resolveAvatarForAngle,
} from '../shared/utils/avatarAngleEngine.ts';
import { createDefaultAvatarConfig } from '../shared/utils/avatarCatalog.ts';
import { buildAvatarRigManifest } from '../shared/utils/avatarRigBridge.ts';

test('360 angle engine enforces unidirectional inheritance from frente', () => {
  const base = createDefaultAvatarConfig();
  assert.equal(resolveAvatarForAngle(base, 'frente').hairColor, base.hairColor);

  // Editing frente updates all angles that do not have local overrides
  const updatedFront = patchAvatarForAngle(base, 'frente', {
    hairColor: '#1E40AF',
    outfit: 'jaqueta_aberta',
  });
  assert.equal(resolveAvatarForAngle(updatedFront, 'tres_quartos').hairColor, '#1E40AF');
  assert.equal(resolveAvatarForAngle(updatedFront, 'costas').hairColor, '#1E40AF');
  assert.equal(resolveAvatarForAngle(updatedFront, 'perfil_dir').outfit, 'jaqueta_aberta');

  // Editing perfil_dir saves ONLY local override and NEVER mutates frente or costas
  const updatedProfile = patchAvatarForAngle(updatedFront, 'perfil_dir', {
    hairColor: '#DC2626',
  });
  assert.equal(resolveAvatarForAngle(updatedProfile, 'perfil_dir').hairColor, '#DC2626');
  assert.equal(resolveAvatarForAngle(updatedProfile, 'frente').hairColor, '#1E40AF');
  assert.equal(resolveAvatarForAngle(updatedProfile, 'costas').hairColor, '#1E40AF');
  assert.equal(countAngleOverrides(updatedProfile, 'perfil_dir'), 1);

  // Resetting overrides restores inheritance from frente
  const reset = resetAngleOverrides(updatedProfile, 'perfil_dir');
  assert.equal(countAngleOverrides(reset, 'perfil_dir'), 0);
  assert.equal(resolveAvatarForAngle(reset, 'perfil_dir').hairColor, '#1E40AF');
});

test('buildAvatarRigManifest exposes standardized 2D rig bones and pivots', () => {
  const base = createDefaultAvatarConfig();
  const manifest = buildAvatarRigManifest('Teste', base);
  assert.equal(manifest.version, '1.0');
  assert.equal(manifest.viewBox, '0 0 320 640');
  const boneIds = new Set(manifest.bones.map((b) => b.id));
  for (const required of ['pelvis', 'torso', 'neck', 'head', 'arm_upper_l', 'hand_l', 'thigh_r', 'foot_r']) {
    assert.ok(boneIds.has(required as typeof manifest.bones[number]['id']), `Missing rig bone: ${required}`);
  }
});
