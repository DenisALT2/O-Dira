import type { CharacterAvatarConfig } from '../../../../../../core/types/vault';
import { deriveMaterialRamp, deriveSkinRamp } from '../../../../../../shared/utils/avatarColors';
import {
  computeAvatarAnatomy,
  mirrorSegs,
  reverseSegs,
  segsToPath,
  type AvatarAnatomy,
  type CubicSeg,
} from '../../../../../../shared/utils/avatarAnatomy';
import { normalizeRigPose, type AvatarRigPose, type HandGestureId } from '../../../../../../shared/utils/avatarPoseEngine';
import { renderFootwearFootLocal, renderFootwearShaftLocal } from './avatarFootwear';

export interface FullBodyRenderCtx {
  c: CharacterAvatarConfig;
  pose?: AvatarRigPose;
  skin: ReturnType<typeof deriveSkinRamp>;
  sw: number;
  shadowScale: number;
  hidden?: Record<string, boolean>;
}

const f2 = (n: number) => Number(n.toFixed(2));

const LONG_SLEEVE_OUTFITS = new Set([
  'sueter', 'moletom', 'jaqueta', 'couro', 'trench', 'cyber', 'kimono', 'samurai',
  'armadura', 'paladino', 'gola_alta', 'listrada_gola', 'camisa_aberta', 'camisa_vitoriana',
  'blazer', 'colegial', 'vestido_gotico', 'mago', 'macacao_utilitario', 'gotico', 'realeza', 'sacerdote',
  'agbada', 'kaftan_bordado', 'hanfu_fluido', 'hanbok_jeogori', 'kurta_sherwani', 'abaya_fluida',
  'tunica_keffiyeh', 'blusa_arrastao', 'blusa_bufante_espartilho', 'moletom_cropped', 'tunica_elfica',
]);
const SLEEVELESS_OUTFITS = new Set([
  'sem_camisa', 'regata', 'alca', 'regata_alcinha', 'corset', 'peitoral_tatico', 'nenhum',
]);
const LONG_PANTS = new Set([
  'calca_reta', 'calca_larga', 'jeans_skinny', 'legging', 'calca_cargo', 'calca_alfaiataria', 'jardineira',
  'calca_cargo_fitas', 'calca_parachute',
]);
const WIDE_PANTS = new Set([
  'calca_larga', 'calca_cargo', 'calca_alfaiataria', 'calca_reta', 'jardineira',
  'calca_cargo_fitas', 'calca_parachute',
]);
const SKIRTS = new Set([
  'saia_pregas', 'saia_longa', 'saia_assim',
  'saia_rodada_afro', 'saia_chima_hanbok', 'saia_folk_camadas', 'saia_xadrez_correntes',
]);
const FULL_DRESS_OUTFITS = new Set([
  'vestido', 'vestido_gotico', 'vestido_longo', 'mago', 'gotico', 'realeza',
  'abaya_fluida', 'saree_choli', 'kaftan_bordado',
]);
const LONG_OUTER_SLEEVES = new Set([
  'sobretudo', 'jaqueta_jeans', 'jaqueta_couro', 'bomber', 'blazer_fraque', 'cardiga', 'moletom_aberto', 'kimono_haori',
  'jaqueta_tatica_modular', 'casaco_vitoriano', 'jaqueta_varsity', 'casaco_steampunk',
]);

function resolveMaterials(c: CharacterAvatarConfig) {
  return {
    bottomMat: deriveMaterialRamp(c.bottomColor || '#1e293b', c.outlineColor),
    bottomAccentMat: deriveMaterialRamp(c.bottomAccent || '#64748b', c.outlineColor),
    shoeMat: deriveMaterialRamp(c.footwearColor || '#f8fafc', c.outlineColor),
    shoeAcc: deriveMaterialRamp(c.footwearAccent || '#334155', c.outlineColor),
    legDetMat: deriveMaterialRamp(c.legDetailColor || '#e2e8f0', c.outlineColor),
    gloveMat: deriveMaterialRamp(c.glovesColor || '#1e293b', c.outlineColor),
    outerMat: deriveMaterialRamp(c.outerwearColor || '#334155', c.outlineColor),
    outerAcc: deriveMaterialRamp(c.outerwearAccent || '#94a3b8', c.outlineColor),
    outfitMat: deriveMaterialRamp(c.outfitColor || '#334155', c.outlineColor),
    outfitAcc: deriveMaterialRamp(c.outfitAccent || '#94a3b8', c.outlineColor),
    beltMat: deriveMaterialRamp(c.beltColor || '#3b241a', c.outlineColor),
  };
}

/* ============================================================
 * Local bone shapes (origin (0,0) = parent joint pivot!)
 * Semicircular caps at both ends keep 90°-145° bends gap-free.
 * ============================================================ */

function localThighPath(a: AvatarAnatomy, s: -1 | 1, inflate = 0): string {
  const tH = a.thighHalf + inflate;
  const kH = a.kneeHalf + inflate;
  const L = a.thighLen;
  return [
    `M${f2(s * tH)},0`,
    `C${f2(s * tH)},${f2(-tH * 1.1)} ${f2(-s * tH)},${f2(-tH * 1.1)} ${f2(-s * tH)},0`,
    `C${f2(-s * (tH - 0.5))},${f2(L * 0.38)} ${f2(-s * (kH + 0.8))},${f2(L * 0.72)} ${f2(-s * kH)},${f2(L)}`,
    `C${f2(-s * kH)},${f2(L + kH * 1.05)} ${f2(s * kH)},${f2(L + kH * 1.05)} ${f2(s * kH)},${f2(L)}`,
    `C${f2(s * (kH + 1.3))},${f2(L * 0.68)} ${f2(s * (tH + 1.2))},${f2(L * 0.34)} ${f2(s * tH)},0 Z`,
  ].join(' ');
}

function localThighStrokePath(a: AvatarAnatomy, s: -1 | 1, inflate = 0): string {
  const tH = a.thighHalf + inflate;
  const kH = a.kneeHalf + inflate;
  const L = a.thighLen;
  return [
    `M${f2(s * tH)},0 C${f2(s * (tH + 1.2))},${f2(L * 0.34)} ${f2(s * (kH + 1.3))},${f2(L * 0.68)} ${f2(s * kH)},${f2(L)}`,
    `M${f2(-s * tH)},8 C${f2(-s * (tH - 0.5))},${f2(L * 0.38)} ${f2(-s * (kH + 0.8))},${f2(L * 0.72)} ${f2(-s * kH)},${f2(L)}`,
  ].join(' ');
}

function localShinPath(a: AvatarAnatomy, s: -1 | 1, flare = 0, inflate = 0): string {
  const kH = a.kneeHalf + inflate;
  const cH = a.calfHalf + inflate;
  const aW = a.ankleHalf + flare + inflate;
  const L = a.shinLen;
  return [
    `M${f2(s * kH)},0`,
    `C${f2(s * kH)},${f2(-kH * 1.08)} ${f2(-s * kH)},${f2(-kH * 1.08)} ${f2(-s * kH)},0`,
    `C${f2(-s * (cH - 0.3 + flare * 0.35))},${f2(L * 0.28)} ${f2(-s * (aW + 0.8))},${f2(L * 0.68)} ${f2(-s * aW)},${f2(L)}`,
    `C${f2(-s * aW)},${f2(L + aW * 0.6)} ${f2(s * aW)},${f2(L + aW * 0.6)} ${f2(s * aW)},${f2(L)}`,
    `C${f2(s * (aW + 1.2))},${f2(L * 0.64)} ${f2(s * (cH + 1.3 + flare * 0.35))},${f2(L * 0.24)} ${f2(s * kH)},0 Z`,
  ].join(' ');
}

function localShinStrokePath(a: AvatarAnatomy, s: -1 | 1, flare = 0, inflate = 0): string {
  const kH = a.kneeHalf + inflate;
  const cH = a.calfHalf + inflate;
  const aW = a.ankleHalf + flare + inflate;
  const L = a.shinLen;
  return [
    `M${f2(s * kH)},0 C${f2(s * (cH + 1.3 + flare * 0.35))},${f2(L * 0.24)} ${f2(s * (aW + 1.2))},${f2(L * 0.64)} ${f2(s * aW)},${f2(L)}`,
    `M${f2(-s * kH)},0 C${f2(-s * (cH - 0.3 + flare * 0.35))},${f2(L * 0.28)} ${f2(-s * (aW + 0.8))},${f2(L * 0.68)} ${f2(-s * aW)},${f2(L)}`,
  ].join(' ');
}

function localUpperArmPath(a: AvatarAnatomy, inflate = 0): string {
  const R = a.deltoidR + inflate;
  const uH = a.upperArmHalf + inflate;
  const eH = a.elbowHalf + inflate;
  const L = a.upperArmLen;
  return [
    `M${f2(-R)},2`,
    `C${f2(-R)},${f2(-R * 1.14)} ${f2(R)},${f2(-R * 1.14)} ${f2(R)},2`,
    `C${f2(R + 0.4)},16 ${f2(uH + 0.6)},${f2(L * 0.45)} ${f2(eH)},${f2(L)}`,
    `C${f2(eH)},${f2(L + eH * 1.15)} ${f2(-eH)},${f2(L + eH * 1.15)} ${f2(-eH)},${f2(L)}`,
    `C${f2(-uH - 0.8)},${f2(L * 0.55)} ${f2(-R - 0.4)},16 ${f2(-R)},2 Z`,
  ].join(' ');
}

function localUpperArmStrokePath(a: AvatarAnatomy, side: 'left' | 'right', inflate = 0): string {
  const R = a.deltoidR + inflate;
  const uH = a.upperArmHalf + inflate;
  const eH = a.elbowHalf + inflate;
  const L = a.upperArmLen;
  if (side === 'left') {
    return [
      `M${f2(-R * 0.35)},${f2(-R * 0.98)} C${f2(-R * 0.92)},${f2(-R * 0.85)} ${f2(-R - 0.3)},${f2(-R * 0.1)} ${f2(-R)},2 C${f2(-R - 0.4)},16 ${f2(-uH - 0.8)},${f2(L * 0.55)} ${f2(-eH)},${f2(L)}`,
      `M${f2(R * 0.96)},15 C${f2(uH + 0.6)},${f2(L * 0.45)} ${f2(eH + 0.3)},${f2(L * 0.78)} ${f2(eH)},${f2(L)}`,
    ].join(' ');
  }
  return [
    `M${f2(R * 0.35)},${f2(-R * 0.98)} C${f2(R * 0.92)},${f2(-R * 0.85)} ${f2(R + 0.3)},${f2(-R * 0.1)} ${f2(R)},2 C${f2(R + 0.4)},16 ${f2(uH + 0.8)},${f2(L * 0.55)} ${f2(eH)},${f2(L)}`,
    `M${f2(-R * 0.96)},15 C${f2(-uH - 0.6)},${f2(L * 0.45)} ${f2(-eH - 0.3)},${f2(L * 0.78)} ${f2(-eH)},${f2(L)}`,
  ].join(' ');
}

function localShortSleevePath(a: AvatarAnatomy, extraFlare = 0): string {
  const R = a.deltoidR + 1.2 + extraFlare * 0.4;
  const uH = a.upperArmHalf + 4.0 + extraFlare;
  const y = a.upperArmLen * (extraFlare > 0 ? 0.64 : 0.52);
  return [
    `M${f2(-R)},2`,
    `C${f2(-R)},${f2(-R * 1.18)} ${f2(R)},${f2(-R * 1.18)} ${f2(R)},2`,
    `C${f2(R + 0.8)},16 ${f2(uH + 0.8)},${f2(y * 0.68)} ${f2(uH)},${f2(y)}`,
    `Q0,${f2(y + 4.5)} ${f2(-uH)},${f2(y)}`,
    `C${f2(-uH - 0.8)},${f2(y * 0.68)} ${f2(-R - 0.8)},16 ${f2(-R)},2 Z`,
  ].join(' ');
}

function localShortSleeveStrokePath(a: AvatarAnatomy, side: 'left' | 'right', extraFlare = 0): string {
  const R = a.deltoidR + 1.2 + extraFlare * 0.4;
  const uH = a.upperArmHalf + 4.0 + extraFlare;
  const y = a.upperArmLen * (extraFlare > 0 ? 0.64 : 0.52);
  if (side === 'left') {
    return [
      `M${f2(-R * 0.45)},${f2(-R * 0.96)} C${f2(-R * 0.94)},${f2(-R * 0.78)} ${f2(-R)},${f2(-R * 0.1)} ${f2(-R)},2`,
      `C${f2(-R - 0.8)},16 ${f2(-uH - 0.8)},${f2(y * 0.68)} ${f2(-uH)},${f2(y)}`,
      `Q0,${f2(y + 4.5)} ${f2(uH)},${f2(y)}`,
      `C${f2(uH + 0.8)},${f2(y * 0.68)} ${f2(R + 0.6)},24 ${f2(R)},14`,
    ].join(' ');
  }
  return [
    `M${f2(R * 0.45)},${f2(-R * 0.96)} C${f2(R * 0.94)},${f2(-R * 0.78)} ${f2(R)},${f2(-R * 0.1)} ${f2(R)},2`,
    `C${f2(R + 0.8)},16 ${f2(uH + 0.8)},${f2(y * 0.68)} ${f2(uH)},${f2(y)}`,
    `Q0,${f2(y + 4.5)} ${f2(-uH)},${f2(y)}`,
    `C${f2(-uH - 0.8)},${f2(y * 0.68)} ${f2(-R - 0.6)},24 ${f2(-R)},14`,
  ].join(' ');
}

function localForearmPath(a: AvatarAnatomy, inflate = 0, cuffFlare = 0): string {
  const eH = a.elbowHalf + inflate;
  const fH = a.forearmHalf + inflate;
  const wH = a.wristHalf + inflate + cuffFlare;
  const F = a.forearmLen;
  return [
    `M${f2(-eH)},0`,
    `C${f2(-eH)},${f2(-eH * 1.18)} ${f2(eH)},${f2(-eH * 1.18)} ${f2(eH)},0`,
    `C${f2(fH + 0.8)},${f2(F * 0.22)} ${f2(wH + 0.9)},${f2(F * 0.7)} ${f2(wH)},${f2(F)}`,
    `L${f2(-wH)},${f2(F)}`,
    `C${f2(-wH - 0.5)},${f2(F * 0.7)} ${f2(-fH - 0.6)},${f2(F * 0.25)} ${f2(-eH)},0 Z`,
  ].join(' ');
}

function localForearmStrokePath(a: AvatarAnatomy, inflate = 0, cuffFlare = 0): string {
  const eH = a.elbowHalf + inflate;
  const fH = a.forearmHalf + inflate;
  const wH = a.wristHalf + inflate + cuffFlare;
  const F = a.forearmLen;
  return [
    `M${f2(-eH)},0 C${f2(-fH - 0.6)},${f2(F * 0.25)} ${f2(-wH - 0.5)},${f2(F * 0.7)} ${f2(-wH)},${f2(F)}`,
    `M${f2(eH)},0 C${f2(fH + 0.8)},${f2(F * 0.22)} ${f2(wH + 0.9)},${f2(F * 0.7)} ${f2(wH)},${f2(F)}`,
  ].join(' ');
}

/* ============================================================
 * 5 Expressive Hand Gestures (origin (0,0) = wrist pivot)
 * ============================================================ */

function getHandPaths(gesture: HandGestureId): { fill: string; openStroke: string } {
  switch (gesture) {
    case 'punho':
      return {
        fill: 'M-4.8,-1 C-6.4,3.5 -7.8,9.5 -6.2,14.8 C-4.8,18.2 4.6,18.4 6.6,14.6 C8.4,10.8 7.8,4.6 5.0,-1 C4.6,-4.2 -4.6,-4.2 -4.8,-1 Z',
        openStroke: 'M-4.8,-1 C-6.4,3.5 -7.8,9.5 -6.2,14.8 C-4.8,18.2 4.6,18.4 6.6,14.6 C8.4,10.8 7.8,4.6 5.0,-1 M-4.2,11.8 Q0,13.6 4.8,11.2',
      };
    case 'aberta':
      return {
        fill: 'M-4.9,-1 C-6.6,4 -9.8,9.5 -12.6,15.2 C-13.4,16.8 -11.4,18.2 -9.6,16.2 C-7.8,14.2 -6.2,12 -5.0,10.4 C-6.4,16.6 -7.8,24.4 -6.8,28.8 C-6.2,30.6 -4.0,30.2 -3.4,27.8 C-2.6,23.6 -1.8,18.2 -1.2,14.2 C-0.8,19.2 -0.6,26.2 0.4,30.4 C1.0,32.2 3.2,31.8 3.2,29.4 C3.2,24.8 3.0,18.6 3.0,14.4 C4.2,18.6 5.6,24.2 7.2,27.2 C8.2,28.8 10.0,27.8 9.2,25.4 C7.8,21.0 6.6,15.6 6.2,11.6 C8.2,14.2 10.4,16.4 12.2,16.2 C13.6,16.0 13.6,14.0 12.0,12.2 C9.2,9.2 6.8,5.4 5.0,-1 C4.8,-4.2 -4.8,-4.2 -4.9,-1 Z',
        openStroke: 'M-4.9,-1 C-6.6,4 -9.8,9.5 -12.6,15.2 C-13.4,16.8 -11.4,18.2 -9.6,16.2 C-7.8,14.2 -6.2,12 -5.0,10.4 C-6.4,16.6 -7.8,24.4 -6.8,28.8 C-6.2,30.6 -4.0,30.2 -3.4,27.8 C-2.6,23.6 -1.8,18.2 -1.2,14.2 C-0.8,19.2 -0.6,26.2 0.4,30.4 C1.0,32.2 3.2,31.8 3.2,29.4 C3.2,24.8 3.0,18.6 3.0,14.4 C4.2,18.6 5.6,24.2 7.2,27.2 C8.2,28.8 10.0,27.8 9.2,25.4 C7.8,21.0 6.6,15.6 6.2,11.6 C8.2,14.2 10.4,16.4 12.2,16.2 C13.6,16.0 13.6,14.0 12.0,12.2 C9.2,9.2 6.8,5.4 5.0,-1',
      };
    case 'apontando':
      return {
        fill: 'M-4.8,-1 C-6.2,4 -7.4,10 -5.8,14.8 C-4.4,16.8 -2.2,17.2 -1.2,16.8 L-1.2,29.6 C-1.2,31.8 1.4,31.8 1.6,29.6 L2.2,16.6 C4.8,16.8 7.0,14.4 7.2,11.0 C7.4,7.4 6.6,3.4 5.0,-1 C4.6,-4.2 -4.6,-4.2 -4.8,-1 Z',
        openStroke: 'M-4.8,-1 C-6.2,4 -7.4,10 -5.8,14.8 C-4.4,16.8 -2.2,17.2 -1.2,16.8 L-1.2,29.6 C-1.2,31.8 1.4,31.8 1.6,29.6 L2.2,16.6 C4.8,16.8 7.0,14.4 7.2,11.0 C7.4,7.4 6.6,3.4 5.0,-1',
      };
    case 'paz':
      return {
        fill: 'M-4.8,-1 C-6.2,4 -7.4,10 -5.8,14.8 C-4.6,16.8 -3.0,17.2 -2.4,16.8 L-5.2,29.0 C-5.8,31.2 -3.4,32.0 -2.4,29.8 L0.2,18.2 L2.8,29.8 C3.6,32.0 6.0,31.2 5.4,29.0 L3.4,16.6 C5.8,16.2 7.4,14.0 7.4,10.8 C7.4,7.2 6.4,3.4 5.0,-1 C4.6,-4.2 -4.6,-4.2 -4.8,-1 Z',
        openStroke: 'M-4.8,-1 C-6.2,4 -7.4,10 -5.8,14.8 C-4.6,16.8 -3.0,17.2 -2.4,16.8 L-5.2,29.0 C-5.8,31.2 -3.4,32.0 -2.4,29.8 L0.2,18.2 L2.8,29.8 C3.6,32.0 6.0,31.2 5.4,29.0 L3.4,16.6 C5.8,16.2 7.4,14.0 7.4,10.8 C7.4,7.2 6.4,3.4 5.0,-1',
      };
    case 'relaxada':
    default:
      return {
        fill: 'M-4.9,-1 C-5.8,4.2 -7.4,10.2 -10.8,17.2 C-11.6,19.0 -9.4,20.2 -7.8,18.0 C-6.2,15.6 -5.0,13.0 -3.8,11.2 C-4.4,17.0 -5.4,24.4 -4.6,29.4 C-4.2,31.4 -2.0,31.2 -1.2,28.8 C-0.2,24.8 0.4,19.0 1.0,15.2 C1.8,19.6 3.0,24.4 4.4,27.6 C5.2,29.4 7.0,28.6 6.6,26.4 C6.0,22.2 5.4,16.4 5.4,11.8 C6.8,14.2 8.8,16.2 10.6,16.4 C12.0,16.6 12.2,14.6 10.8,12.8 C8.4,9.8 6.4,5.8 5.0,-1 C4.8,-4.2 -4.8,-4.2 -4.9,-1 Z',
        openStroke: 'M-4.9,-1 C-5.8,4.2 -7.4,10.2 -10.8,17.2 C-11.6,19.0 -9.4,20.2 -7.8,18.0 C-6.2,15.6 -5.0,13.0 -3.8,11.2 C-4.4,17.0 -5.4,24.4 -4.6,29.4 C-4.2,31.4 -2.0,31.2 -1.2,28.8 C-0.2,24.8 0.4,19.0 1.0,15.2 C1.8,19.6 3.0,24.4 4.4,27.6 C5.2,29.4 7.0,28.6 6.6,26.4 C6.0,22.2 5.4,16.4 5.4,11.8 C6.8,14.2 8.8,16.2 10.6,16.4 C12.0,16.6 12.2,14.6 10.8,12.8 C8.4,9.8 6.4,5.8 5.0,-1',
      };
  }
}

/* ============================================================
 * Hybrid Tail (anchored inside pelvis)
 * ============================================================ */

export function renderHybridTail(ctx: FullBodyRenderCtx) {
  const { c, sw } = ctx;
  const tailId = c.hybridTail || 'nenhum';
  if (tailId === 'nenhum' || ctx.hidden?.hybrid_tail) return null;
  const col = c.hybridTailColor || c.hairColor || '#f59e0b';
  const mat = deriveMaterialRamp(col, c.outlineColor);

  return (
    <g id="rig-tail" data-rig-bone="tail" data-pivot-x="160" data-pivot-y="316" data-export-part="back_accessory">
      {tailId === 'gato' && (
        <path d="M160,316 C198,324 238,302 246,262 C250,242 238,228 228,236 C220,242 232,256 226,274 C218,296 190,308 160,306 Z" fill={mat.base} stroke={mat.ink} strokeWidth={sw} strokeLinejoin="round" />
      )}
      {tailId === 'raposa' && (
        <g>
          <path d="M160,316 C204,332 252,304 260,254 C264,230 242,216 224,236 C206,256 196,292 160,302 Z" fill={mat.base} stroke={mat.ink} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M238,228 C252,222 260,234 256,254 C248,248 238,244 228,244 Z" fill="#FFF7ED" stroke="none" />
        </g>
      )}
      {tailId === 'lobo' && (
        <path d="M160,316 C198,334 242,332 254,296 C260,278 244,264 228,278 C210,294 188,304 160,304 Z" fill={mat.base} stroke={mat.ink} strokeWidth={sw} strokeLinejoin="round" />
      )}
      {tailId === 'demonio' && (
        <g>
          <path d="M160,314 C205,326 240,296 246,256" fill="none" stroke={mat.ink} strokeWidth={sw + 2.8} strokeLinecap="round" />
          <path d="M160,314 C205,326 240,296 246,256" fill="none" stroke={mat.base} strokeWidth={sw + 0.8} strokeLinecap="round" />
          <polygon points="246,256 236,244 258,238 254,260" fill={mat.base} stroke={mat.ink} strokeWidth={sw * 0.9} strokeLinejoin="round" />
        </g>
      )}
      {tailId === 'dragao' && (
        <g>
          <path d="M160,316 C206,336 248,322 264,282 C250,282 232,292 214,296 C194,300 176,304 160,302 Z" fill={mat.base} stroke={mat.ink} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M210,296 L216,284 L224,294 M232,291 L238,278 L246,286" fill={mat.shade} stroke={mat.ink} strokeWidth={sw * 0.8} strokeLinejoin="round" />
        </g>
      )}
      {tailId === 'coelho' && <circle cx={190} cy={316} r={14} fill={mat.base} stroke={mat.ink} strokeWidth={sw} />}
      {tailId === 'sereia' && (
        <path d="M160,314 C196,330 232,356 246,396 C262,388 272,398 264,414 C248,408 238,418 228,426 C220,404 202,366 160,330 Z" fill={mat.base} stroke={mat.ink} strokeWidth={sw} strokeLinejoin="round" />
      )}
    </g>
  );
}

/* ============================================================
 * Back Outerwear / Cape Layer (rendered BEHIND legs & body!)
 * ============================================================ */

export function renderOuterwearBackLayer(ctx: FullBodyRenderCtx) {
  const { c, sw } = ctx;
  const a = computeAvatarAnatomy(c);
  const { outerMat, outfitMat } = resolveMaterials(c);
  const outerId = c.outerwear || 'nenhum';
  const outfitId = c.outfit || 'nenhum';
  const cx = a.cx;
  const sH = a.shoulderHalfW + 6;

  const hasBackOuter = outerId === 'sobretudo' || outerId === 'capa_longa' || outerId === 'capa_curta' || outerId === 'cardiga' || outerId === 'kimono_haori';
  const hasBackDress = outfitId === 'vestido_longo' || outfitId === 'mago' || outfitId === 'vestido_gotico';
  if (!hasBackOuter && !hasBackDress) return null;

  const hemY =
    outerId === 'capa_longa' || outerId === 'sobretudo'
      ? a.ankleY - 24
      : outerId === 'cardiga'
        ? a.kneeY + 12
        : outerId === 'capa_curta'
          ? a.pelvisBotY + 18
          : a.hipJointY + 34;

  const hemSpread = outerId === 'capa_longa' ? a.hipHalfW + 46 : outerId === 'sobretudo' ? a.hipHalfW + 30 : a.hipHalfW + 24;

  return (
    <g data-export-part="back_accessory" strokeLinecap="round" strokeLinejoin="round">
      {hasBackOuter && (
        <path
          d={`M${f2(cx - sH)},${f2(a.shoulderY)} C${f2(cx - sH - 12)},${f2((a.shoulderY + hemY) * 0.48)} ${f2(cx - hemSpread - 6)},${f2(hemY - 36)} ${f2(cx - hemSpread)},${f2(hemY)} Q${cx},${f2(hemY + 12)} ${f2(cx + hemSpread)},${f2(hemY)} C${f2(cx + hemSpread + 6)},${f2(hemY - 36)} ${f2(cx + sH + 12)},${f2((a.shoulderY + hemY) * 0.48)} ${f2(cx + sH)},${f2(a.shoulderY)} Z`}
          fill={outerMat.deep}
          stroke={outerMat.ink}
          strokeWidth={sw}
        />
      )}
      {hasBackDress && !hasBackOuter && (
        <path
          d={`M${f2(cx - a.waistHalfW)},${f2(a.waistY)} C${f2(cx - a.hipHalfW - 18)},${f2(a.kneeY)} ${f2(cx - a.hipHalfW - 30)},${f2(a.ankleY - 40)} ${f2(cx - a.hipHalfW - 34)},${f2(a.ankleY - 12)} Q${cx},${f2(a.ankleY + 4)} ${f2(cx + a.hipHalfW + 34)},${f2(a.ankleY - 12)} C${f2(cx + a.hipHalfW + 30)},${f2(a.ankleY - 40)} ${f2(cx + a.hipHalfW + 18)},${f2(a.kneeY)} ${f2(cx + a.waistHalfW)},${f2(a.waistY)} Z`}
          fill={outfitMat.deep}
          stroke={outfitMat.ink}
          strokeWidth={sw}
        />
      )}
    </g>
  );
}

/* ============================================================
 * Articulated Leg (thigh -> knee -> shin + boot shaft -> ankle -> foot)
 * ============================================================ */

export function renderArticulatedLeg(ctx: FullBodyRenderCtx, side: 'left' | 'right') {
  const { c, skin, sw, shadowScale } = ctx;
  const a = computeAvatarAnatomy(c);
  const pose = normalizeRigPose(ctx.pose ?? c.rigPose);
  const mats = resolveMaterials(c);
  const { bottomMat, bottomAccentMat, shoeMat, shoeAcc, legDetMat, outfitMat } = mats;

  const s: -1 | 1 = side === 'left' ? -1 : 1;
  const tag = side === 'left' ? 'l' : 'r';
  const hip = side === 'left' ? a.JOINTS.leftHip : a.JOINTS.rightHip;
  const thighDeg = side === 'left' ? pose.joints.leftThigh : pose.joints.rightThigh;
  const shinDeg = side === 'left' ? pose.joints.leftShin : pose.joints.rightShin;
  const footDeg = side === 'left' ? pose.joints.leftFoot : pose.joints.rightFoot;

  const outfitId = c.outfit || 'nenhum';
  const isJumpsuit = outfitId === 'macacao_utilitario';
  const bottomId = isJumpsuit ? 'calca_reta' : c.bottomOutfit || 'calca_reta';
  const legDetId = c.legDetail || 'nenhum';
  const isLongPants = LONG_PANTS.has(bottomId);
  const isWidePants = WIDE_PANTS.has(bottomId);
  const isShorts = bottomId === 'short_casual' || bottomId === 'bermuda';
  const pantsMat = isJumpsuit ? outfitMat : bottomMat;
  const pantsFlare = bottomId === 'calca_larga' ? 6.5 : bottomId === 'calca_cargo' ? 4.0 : bottomId === 'calca_alfaiataria' ? 2.5 : 0;
  const pantsInflate = isWidePants ? 2.2 : isLongPants ? 1.0 : 0;
  const shortsLen = bottomId === 'bermuda' ? a.thighLen * 0.62 : a.thighLen * 0.36;

  const hasFullTights = !isLongPants && (legDetId === 'meia_calca_lisa' || legDetId === 'meia_rasgada');
  const hasFishnet = !isLongPants && legDetId === 'meia_arrastao';
  const legFill = isLongPants ? pantsMat.base : hasFullTights ? legDetMat.base : skin.base;
  const legShade = isLongPants ? pantsMat.shade : hasFullTights ? legDetMat.shade : skin.midShade;
  const legInk = isLongPants ? pantsMat.ink : hasFullTights ? legDetMat.ink : skin.ink;

  const fwCtx = { c, a, side, s, skin, shoeMat, shoeAcc, legDetMat, sw, shadowScale };

  const renderShinTube = () => (
    <g>
      <path d={localShinPath(a, s, isLongPants ? pantsFlare : 0, pantsInflate)} fill={legFill} stroke="none" />
      {shadowScale > 0.08 && (
        <path
          d={`M${f2(-s * (a.kneeHalf + pantsInflate - 0.5))},4 C${f2(-s * (a.calfHalf + pantsInflate - 1))},${f2(a.shinLen * 0.3)} ${f2(-s * (a.ankleHalf + pantsInflate - 0.5))},${f2(a.shinLen * 0.7)} ${f2(-s * (a.ankleHalf + pantsInflate - 0.5))},${f2(a.shinLen)} L${f2(-s * (a.ankleHalf + pantsInflate - 4))},${f2(a.shinLen)} C${f2(-s * (a.ankleHalf + pantsInflate - 3.5))},${f2(a.shinLen * 0.7)} ${f2(-s * (a.calfHalf + pantsInflate - 4.5))},${f2(a.shinLen * 0.3)} ${f2(-s * (a.kneeHalf + pantsInflate - 4))},4 Z`}
          fill={legShade}
          opacity={Math.min(0.45, 0.28 * shadowScale)}
        />
      )}
      {/* Fishnet crosshatch on bare shin */}
      {hasFishnet && (
        <g stroke={legDetMat.ink} strokeWidth="0.7" opacity="0.52">
          {[18, 38, 58, 78, 98, 116].map((y) => (
            <path key={y} d={`M${f2(-a.calfHalf + 2)},${y} L${f2(a.calfHalf - 2)},${y + 14} M${f2(a.calfHalf - 2)},${y} L${f2(-a.calfHalf + 2)},${y + 14}`} />
          ))}
        </g>
      )}
      {/* Knee-high / over-the-knee socks */}
      {!isLongPants && (legDetId === 'meia_alta' || legDetId === 'meia_acima_joelho') && (
        <g>
          <path
            d={`M${f2(-a.ankleHalf - 0.8)},${f2(a.shinLen)} L${f2(-a.calfHalf - 0.8)},${legDetId === 'meia_acima_joelho' ? 4 : 20} Q0,${legDetId === 'meia_acima_joelho' ? 0 : 16} ${f2(a.calfHalf + 0.8)},${legDetId === 'meia_acima_joelho' ? 4 : 20} L${f2(a.ankleHalf + 0.8)},${f2(a.shinLen)} Z`}
            fill={legDetMat.base}
            stroke={legDetMat.ink}
            strokeWidth={sw * 0.85}
          />
          {legDetId === 'meia_acima_joelho' && (
            <g stroke={bottomAccentMat.highlight} strokeWidth="2.4">
              <line x1={f2(-a.calfHalf)} y1="12" x2={f2(a.calfHalf)} y2="12" />
              <line x1={f2(-a.calfHalf)} y1="19" x2={f2(a.calfHalf)} y2="19" />
            </g>
          )}
        </g>
      )}
      {/* Athletic wraps */}
      {legDetId === 'faixas_atleta' && (
        <path
          d={`M${f2(-a.calfHalf)},44 L${f2(a.calfHalf)},54 M${f2(a.calfHalf)},44 L${f2(-a.calfHalf)},54 M${f2(-a.ankleHalf - 1)},74 L${f2(a.ankleHalf + 1)},84 M${f2(a.ankleHalf + 1)},74 L${f2(-a.ankleHalf - 1)},84`}
          fill="none"
          stroke={legDetMat.base}
          strokeWidth={sw * 1.4}
        />
      )}
      {/* Pants cuffed hem for baggy/cargo */}
      {isLongPants && bottomId === 'calca_cargo' && (
        <path
          d={`M${f2(-a.ankleHalf - pantsFlare - 1)},${f2(a.shinLen - 8)} Q0,${f2(a.shinLen - 4)} ${f2(a.ankleHalf + pantsFlare + 1)},${f2(a.shinLen - 8)}`}
          fill="none"
          stroke={pantsMat.ink}
          strokeWidth={sw * 0.8}
        />
      )}
      <path d={localShinStrokePath(a, s, isLongPants ? pantsFlare : 0, pantsInflate)} fill="none" stroke={legInk} strokeWidth={sw} />
      {isLongPants && (
        <path
          d={`M${f2(-a.ankleHalf - pantsFlare - pantsInflate)},${f2(a.shinLen)} Q0,${f2(a.shinLen + 3)} ${f2(a.ankleHalf + pantsFlare + pantsInflate)},${f2(a.shinLen)}`}
          fill="none"
          stroke={legInk}
          strokeWidth={sw * 0.9}
        />
      )}
      {legDetId === 'joelheira' && (
        <path
          d={`M${f2(-a.kneeHalf - 1.5)},-4 C${f2(-a.kneeHalf - 1.5)},-12 ${f2(a.kneeHalf + 1.5)},-12 ${f2(a.kneeHalf + 1.5)},-4 L${f2(a.kneeHalf + 1.2)},8 Q0,12 ${f2(-a.kneeHalf - 1.2)},8 Z`}
          fill={legDetMat.base}
          stroke={legDetMat.ink}
          strokeWidth={sw * 0.9}
        />
      )}
    </g>
  );

  return (
    <g
      key={side}
      id={`rig-thigh-${tag}`}
      data-rig-bone={`thigh_${tag}`}
      data-pivot-x={f2(hip.x)}
      data-pivot-y={f2(hip.y)}
      data-export-part="body_skin"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={`translate(${f2(hip.x)},${f2(hip.y)}) rotate(${thighDeg})`}
    >
      {/* 1. Thigh segment (origin = hip joint) */}
      <path d={localThighPath(a, s, pantsInflate)} fill={legFill} stroke="none" />
      {shadowScale > 0.08 && (
        <path
          d={`M${f2(-s * (a.thighHalf + pantsInflate - 0.5))},6 C${f2(-s * (a.thighHalf + pantsInflate - 1))},${f2(a.thighLen * 0.36)} ${f2(-s * (a.kneeHalf + pantsInflate - 0.5))},${f2(a.thighLen * 0.72)} ${f2(-s * (a.kneeHalf + pantsInflate - 0.5))},${f2(a.thighLen + 2)} L${f2(-s * (a.kneeHalf + pantsInflate - 4.2))},${f2(a.thighLen + 2)} C${f2(-s * (a.kneeHalf + pantsInflate - 4))},${f2(a.thighLen * 0.72)} ${f2(-s * (a.thighHalf + pantsInflate - 5.2))},${f2(a.thighLen * 0.36)} ${f2(-s * (a.thighHalf + pantsInflate - 5.5))},6 Z`}
          fill={legShade}
          opacity={Math.min(0.45, 0.28 * shadowScale)}
        />
      )}
      {hasFishnet && (
        <g stroke={legDetMat.ink} strokeWidth="0.7" opacity="0.52">
          {[22, 42, 62, 82, 102].map((y) => (
            <path key={y} d={`M${f2(-a.thighHalf + 2)},${y} L${f2(a.thighHalf - 2)},${y + 14} M${f2(a.thighHalf - 2)},${y} L${f2(-a.thighHalf + 2)},${y + 14}`} />
          ))}
        </g>
      )}
      {legDetId === 'meia_rasgada' && !isLongPants && (
        <ellipse cx={f2(s * 2)} cy={f2(a.thighLen * 0.55)} rx="5.5" ry="3.2" fill={skin.base} stroke={legDetMat.ink} strokeWidth="0.8" />
      )}
      <path d={localThighStrokePath(a, s, pantsInflate)} fill="none" stroke={legInk} strokeWidth={sw} />

      {/* Shorts leg cuff */}
      {isShorts && (
        <g>
          {shadowScale > 0.08 && (
            <path
              d={`M${f2(s * (a.thighHalf + 0.5))},${f2(shortsLen)} Q0,${f2(shortsLen + 5)} ${f2(-s * a.thighHalf)},${f2(shortsLen - 1)} L${f2(-s * a.thighHalf)},${f2(shortsLen + 6)} Q0,${f2(shortsLen + 10)} ${f2(s * a.thighHalf)},${f2(shortsLen + 6)} Z`}
              fill={skin.midShade}
              opacity={Math.min(0.42, 0.3 * shadowScale)}
              stroke="none"
            />
          )}
          <path
            d={`M${f2(s * (a.thighHalf + 2.4))},-14 C${f2(s * (a.thighHalf + 3.6))},${f2(shortsLen * 0.4)} ${f2(s * (a.thighHalf + 3.0))},${f2(shortsLen * 0.8)} ${f2(s * (a.thighHalf + 2.6))},${f2(shortsLen)} Q0,${f2(shortsLen + 3.5)} ${f2(-s * (a.thighHalf + 1.4))},${f2(shortsLen - 2)} L${f2(-s * (a.thighHalf + 1.4))},-14 Z`}
            fill={bottomMat.base}
            stroke={bottomMat.ink}
            strokeWidth={sw}
          />
        </g>
      )}
      {/* Cargo side pocket & Techwear straps / Parachute gathers */}
      {(bottomId === 'calca_cargo' || bottomId === 'bermuda' || bottomId === 'calca_cargo_fitas') && (
        <g>
          <path
            d={`M${f2(s * (a.thighHalf - 1))},${f2(a.thighLen * 0.44)} L${f2(s * (a.thighHalf + 4.5))},${f2(a.thighLen * 0.46)} L${f2(s * (a.kneeHalf + 5.5))},${f2(a.thighLen * 0.7)} Q${f2(s * (a.kneeHalf + 2))},${f2(a.thighLen * 0.74)} ${f2(s * (a.kneeHalf - 2.5))},${f2(a.thighLen * 0.7)} Z`}
            fill={bottomAccentMat.base}
            stroke={bottomMat.ink}
            strokeWidth={sw * 0.82}
          />
          {bottomId === 'calca_cargo_fitas' && (
            <g stroke={bottomAccentMat.highlight} strokeWidth={sw * 0.9} fill="none">
              <path d={`M${f2(-a.thighHalf - 2)},${f2(a.thighLen * 0.32)} Q0,${f2(a.thighLen * 0.36)} ${f2(a.thighHalf + 2)},${f2(a.thighLen * 0.32)}`} />
              <path d={`M${f2(s * (a.thighHalf + 1))},${f2(a.thighLen * 0.36)} Q${f2(s * (a.thighHalf + 8))},${f2(a.thighLen * 0.62)} ${f2(s * (a.kneeHalf + 3))},${f2(a.thighLen * 0.84)}`} />
            </g>
          )}
        </g>
      )}
      {bottomId === 'calca_parachute' && (
        <path
          d={`M${f2(-a.kneeHalf - 4)},${f2(a.thighLen * 0.86)} Q0,${f2(a.thighLen * 0.92)} ${f2(a.kneeHalf + 4)},${f2(a.thighLen * 0.86)}`}
          fill="none"
          stroke={bottomMat.ink}
          strokeWidth={sw * 0.75}
          opacity="0.65"
        />
      )}
      {/* Articulated Prosthetic Leg overlay (follows thigh + knee + shin!) */}
      {((side === 'left' && c.prostheticLeftLeg && c.prostheticLeftLeg !== 'nenhuma') ||
        (side === 'right' && c.prostheticRightLeg && c.prostheticRightLeg !== 'nenhuma')) && (() => {
        const pStyle = side === 'left' ? c.prostheticLeftLeg : c.prostheticRightLeg;
        const pCol = pStyle === 'steampunk' ? '#b45309' : pStyle === 'esportiva' ? '#18181b' : (c.prostheticColor || '#94a3b8');
        const pAcc = pStyle === 'steampunk' ? '#facc15' : pStyle === 'esportiva' ? '#ef4444' : '#38bdf8';
        return (
          <g data-export-part="prosthetic_leg" stroke="#1e293b" strokeWidth={sw * 0.85}>
            <path d={`M${f2(-a.kneeHalf - 1.5)},${f2(a.thighLen * 0.68)} L${f2(a.kneeHalf + 1.5)},${f2(a.thighLen * 0.68)} L${f2(a.kneeHalf)},${f2(a.thighLen + 4)} L${f2(-a.kneeHalf)},${f2(a.thighLen + 4)} Z`} fill={pCol} />
            <circle cx="0" cy={f2(a.thighLen)} r="5.5" fill={pAcc} />
          </g>
        );
      })()}
      {/* Leg tattoo */}
      {legDetId === 'tatuagem_perna' && !isLongPants && (
        <g fill="none" stroke={legDetMat.ink} strokeWidth="1.15" opacity="0.78" strokeLinecap="round">
          <path d={`M${f2(s * 2)},30 C${f2(s * 7)},44 ${f2(-s * 4)},58 ${f2(s * 3)},74 C${f2(s * 6)},84 ${f2(-s * 2)},94 ${f2(s * 1)},104`} />
          <path d={`M${f2(s * 3)},48 Q${f2(s * 9)},46 ${f2(s * 8)},56 M${f2(-s * 1)},68 Q${f2(-s * 7)},66 ${f2(-s * 6)},76`} />
        </g>
      )}
      {/* Leg belt / thigh harness */}
      {legDetId === 'cinto_coxa' && side === 'left' && (
        <g>
          <path
            d={`M${f2(-a.thighHalf - 2.5)},34 Q0,38 ${f2(a.thighHalf + 2)},34 L${f2(a.thighHalf + 2)},42 Q0,46 ${f2(-a.thighHalf - 2.5)},42 Z`}
            fill={legDetMat.base}
            stroke={legDetMat.ink}
            strokeWidth={sw * 0.85}
          />
          <rect x="-4" y="35.5" width="7" height="7" rx="1.2" fill="#EAB308" stroke={legDetMat.ink} strokeWidth={sw * 0.65} />
        </g>
      )}

      {/* 2. Nested Shin Bone (origin = knee pivot (0, a.thighLen)) */}
      <g
        id={`rig-shin-${tag}`}
        data-rig-bone={`shin_${tag}`}
        data-pivot-x="0"
        data-pivot-y={f2(a.thighLen)}
        transform={`translate(0,${f2(a.thighLen)}) rotate(${shinDeg})`}
      >
        {/* Smart Z-order: honors explicit pantsOverBoots ('over' | 'inside' | 'auto') */}
        {(pose.limbDepth.pantsOverBoots === 'over' ||
          (pose.limbDepth.pantsOverBoots !== 'inside' && isWidePants)) ? (
          <>
            <g
              id={`rig-foot-${tag}`}
              data-rig-bone={`foot_${tag}`}
              data-pivot-x="0"
              data-pivot-y={f2(a.shinLen)}
              transform={`translate(0,${f2(a.shinLen)}) rotate(${footDeg})`}
            >
              {renderFootwearFootLocal(fwCtx)}
            </g>
            {renderFootwearShaftLocal(fwCtx)}
            {renderShinTube()}
          </>
        ) : (
          <>
            {renderShinTube()}
            <g
              id={`rig-foot-${tag}`}
              data-rig-bone={`foot_${tag}`}
              data-pivot-x="0"
              data-pivot-y={f2(a.shinLen)}
              transform={`translate(0,${f2(a.shinLen)}) rotate(${footDeg})`}
            >
              {renderFootwearFootLocal(fwCtx)}
            </g>
            {renderFootwearShaftLocal(fwCtx)}
          </>
        )}

        {/* Minimalist knee mark on bare knee */}
        {!isLongPants && (
          <>
            <ellipse cx="0" cy="2" rx="5.2" ry="3.0" fill={skin.subsurface} opacity="0.22" stroke="none" />
            <path d="M-3.5,2 Q0,3.2 3.5,2" fill="none" stroke={skin.ink} strokeWidth={Math.max(1.2, sw * 0.72)} opacity="0.78" />
          </>
        )}
      </g>
    </g>
  );
}

/* ============================================================
 * Pelvis Base, Skirts, Full Dresses & Waist Belts (inside rig-pelvis)
 * ============================================================ */

export function renderPelvisAndSkirts(ctx: FullBodyRenderCtx) {
  const { c, skin, sw } = ctx;
  const a = computeAvatarAnatomy(c);
  const pose = normalizeRigPose(ctx.pose ?? c.rigPose);
  const { bottomMat, bottomAccentMat, outfitMat, outfitAcc, beltMat } = resolveMaterials(c);
  const cx = a.cx;
  const W = a.waistHalfW;
  const H = a.hipHalfW;
  const wy = a.waistY;
  const pTop = a.pelvisTopY;
  const pBot = a.pelvisBotY;

  const outfitId = c.outfit || 'nenhum';
  const isFullDress = FULL_DRESS_OUTFITS.has(outfitId);
  const isJumpsuit = outfitId === 'macacao_utilitario';
  const bottomId = isJumpsuit ? 'calca_reta' : c.bottomOutfit || 'calca_reta';
  const isLongPants = LONG_PANTS.has(bottomId);
  const isShorts = bottomId === 'short_casual' || bottomId === 'bermuda';
  const isSkirt = SKIRTS.has(bottomId);
  const baseMat = isJumpsuit ? outfitMat : bottomMat;

  const pelvisPath = [
    `M${f2(cx - W)},${f2(wy - 2)}`,
    `C${f2(cx - W - 1.5)},${f2(wy + 12)} ${f2(cx - H - 0.5)},${f2(wy + 24)} ${f2(cx - H)},${f2(wy + 38)}`,
    `C${f2(cx - H + 0.5)},${f2(wy + 50)} ${f2(cx - H * 0.65)},${f2(pBot - 5)} ${f2(cx - 5)},${f2(pBot - 1)}`,
    `Q${f2(cx)},${f2(pBot + 2)} ${f2(cx + 5)},${f2(pBot - 1)}`,
    `C${f2(cx + H * 0.65)},${f2(pBot - 5)} ${f2(cx + H - 0.5)},${f2(wy + 50)} ${f2(cx + H)},${f2(wy + 38)}`,
    `C${f2(cx + H + 0.5)},${f2(wy + 24)} ${f2(cx + W + 1.5)},${f2(wy + 12)} ${f2(cx + W)},${f2(wy - 2)} Z`,
  ].join(' ');
  const pelvisSideStroke = [
    `M${f2(cx - W)},${f2(wy - 2)} C${f2(cx - W - 1.5)},${f2(wy + 12)} ${f2(cx - H - 0.5)},${f2(wy + 24)} ${f2(cx - H)},${f2(wy + 38)}`,
    `M${f2(cx + W)},${f2(wy - 2)} C${f2(cx + W + 1.5)},${f2(wy + 12)} ${f2(cx + H + 0.5)},${f2(wy + 24)} ${f2(cx + H)},${f2(wy + 38)}`,
    `M${f2(cx - 4.5)},${f2(pBot - 1)} Q${f2(cx)},${f2(pBot + 2.5)} ${f2(cx + 4.5)},${f2(pBot - 1)}`,
  ].join(' ');

  // Gentle automatic sway for skirts/dresses responding to average thigh angle
  const skirtSway = Number((((pose.joints.leftThigh + pose.joints.rightThigh) * 0.34)).toFixed(1));

  return (
    <g id="rig-pelvis-mesh" data-export-part="body_skin" strokeLinecap="round" strokeLinejoin="round">
      <path d={pelvisPath} fill={isSkirt || isFullDress || bottomId === 'nenhum' ? skin.base : baseMat.base} stroke="none" />
      <path
        d={isLongPants || isShorts || bottomId === 'nenhum' || isSkirt || isFullDress ? pelvisSideStroke : pelvisPath}
        fill="none"
        stroke={isSkirt || isFullDress || bottomId === 'nenhum' ? skin.ink : baseMat.ink}
        strokeWidth={sw}
      />

      {/* Pants fly & front pockets (hidden for smooth athletic leggings) */}
      {!isSkirt && !isFullDress && bottomId !== 'nenhum' && bottomId !== 'legging' && (
        <path
          d={`M${cx},${wy + 6} L${cx},${wy + 24} M${f2(cx - W + 2)},${wy + 16} Q${f2(cx - W * 0.52)},${wy + 15} ${f2(cx - W * 0.36)},${wy + 6} M${f2(cx + W - 2)},${wy + 16} Q${f2(cx + W * 0.52)},${wy + 15} ${f2(cx + W * 0.36)},${wy + 6}`}
          fill="none"
          stroke={baseMat.ink}
          strokeWidth={Math.max(1, sw * 0.62)}
          opacity={0.62}
        />
      )}
      {bottomId === 'legging' && !isFullDress && (
        <path
          d={`M${f2(cx - W)},${wy + 7} Q${cx},${wy + 10} ${f2(cx + W)},${wy + 7}`}
          fill="none"
          stroke={baseMat.ink}
          strokeWidth={Math.max(0.9, sw * 0.55)}
          opacity={0.55}
        />
      )}

      {/* Skirts (sway naturally with thigh pose!) */}
      {isSkirt && !isFullDress && (
        <g transform={`rotate(${skirtSway} ${cx} ${pTop})`}>
          {bottomId === 'saia_pregas' && (
            <g>
              <path
                d={`M${f2(cx - W - 1)},${pTop + 2} C${f2(cx - H - 6)},${pTop + 30} ${f2(cx - H - 14)},${pBot + 30} ${f2(cx - H - 20)},${pBot + 56} Q${cx},${pBot + 66} ${f2(cx + H + 20)},${pBot + 56} C${f2(cx + H + 14)},${pBot + 30} ${f2(cx + H + 6)},${pTop + 30} ${f2(cx + W + 1)},${pTop + 2} Z`}
                fill={bottomMat.base}
                stroke={bottomMat.ink}
                strokeWidth={sw}
              />
              {[-0.6, -0.2, 0.2, 0.6].map((t) => (
                <path key={t} d={`M${f2(cx + t * W)},${pTop + 10} Q${f2(cx + t * (W + H) * 0.6)},${pBot} ${f2(cx + t * (H + 17))},${pBot + 56}`} fill="none" stroke={bottomMat.ink} strokeWidth={sw * 0.72} opacity={0.55} />
              ))}
            </g>
          )}
          {bottomId === 'saia_longa' && (
            <path
              d={`M${f2(cx - W - 1)},${pTop + 2} C${f2(cx - H - 8)},${pBot + 40} ${f2(cx - H - 22)},${f2(a.ankleY - 40)} ${f2(cx - H - 26)},${f2(a.ankleY - 10)} Q${cx},${f2(a.ankleY + 4)} ${f2(cx + H + 26)},${f2(a.ankleY - 10)} C${f2(cx + H + 22)},${f2(a.ankleY - 40)} ${f2(cx + H + 8)},${pBot + 40} ${f2(cx + W + 1)},${pTop + 2} Z`}
              fill={bottomMat.base}
              stroke={bottomMat.ink}
              strokeWidth={sw}
            />
          )}
          {bottomId === 'saia_assim' && (
            <path
              d={`M${f2(cx - W - 1)},${pTop + 2} C${f2(cx - H - 8)},${pTop + 30} ${f2(cx - H - 14)},${pBot + 20} ${f2(cx - H - 18)},${pBot + 42} Q${cx + 4},${pBot + 72} ${f2(cx + H + 24)},${pBot + 92} C${f2(cx + H + 14)},${pBot + 40} ${f2(cx + H + 6)},${pTop + 30} ${f2(cx + W + 1)},${pTop + 2} Z`}
              fill={bottomMat.base}
              stroke={bottomMat.ink}
              strokeWidth={sw}
            />
          )}
          {bottomId === 'saia_rodada_afro' && (
            <g>
              <path
                d={`M${f2(cx - W - 1)},${pTop + 2} C${f2(cx - H - 24)},${pBot + 36} ${f2(cx - H - 44)},${f2(a.ankleY - 48)} ${f2(cx - H - 48)},${f2(a.ankleY - 14)} Q${cx},${f2(a.ankleY + 8)} ${f2(cx + H + 48)},${f2(a.ankleY - 14)} C${f2(cx + H + 44)},${f2(a.ankleY - 48)} ${f2(cx + H + 24)},${pBot + 36} ${f2(cx + W + 1)},${pTop + 2} Z`}
                fill={bottomMat.base}
                stroke={bottomMat.ink}
                strokeWidth={sw}
              />
              <path
                d={`M${f2(cx - H - 44)},${f2(a.ankleY - 30)} Q${cx},${f2(a.ankleY - 10)} ${f2(cx + H + 44)},${f2(a.ankleY - 30)}`}
                fill="none"
                stroke={bottomAccentMat.highlight}
                strokeWidth={sw * 2.2}
              />
              <path
                d={`M${f2(cx - H - 46)},${f2(a.ankleY - 18)} Q${cx},${f2(a.ankleY + 2)} ${f2(cx + H + 46)},${f2(a.ankleY - 18)}`}
                fill="none"
                stroke={bottomAccentMat.base}
                strokeWidth={sw * 1.1}
                strokeDasharray="6 4"
              />
            </g>
          )}
          {bottomId === 'saia_chima_hanbok' && (
            <g>
              <path
                d={`M${f2(cx - W - 2)},${pTop - 16} C${f2(cx - H - 22)},${pBot + 16} ${f2(cx - H - 40)},${f2(a.ankleY - 36)} ${f2(cx - H - 42)},${f2(a.ankleY - 4)} Q${cx},${f2(a.ankleY + 12)} ${f2(cx + H + 42)},${f2(a.ankleY - 4)} C${f2(cx + H + 40)},${f2(a.ankleY - 36)} ${f2(cx + H + 22)},${pBot + 16} ${f2(cx + W + 2)},${pTop - 16} Z`}
                fill={bottomMat.base}
                stroke={bottomMat.ink}
                strokeWidth={sw}
              />
              {[-0.45, 0, 0.45].map((t) => (
                <path key={t} d={`M${f2(cx + t * W)},${pTop - 10} Q${f2(cx + t * (H + 26))},${f2(a.kneeY)} ${f2(cx + t * (H + 34))},${f2(a.ankleY - 4)}`} fill="none" stroke={bottomMat.shade} strokeWidth={sw * 0.75} opacity="0.55" />
              ))}
            </g>
          )}
          {bottomId === 'saia_folk_camadas' && (
            <g>
              <path
                d={`M${f2(cx - W - 1)},${pTop + 2} C${f2(cx - H - 18)},${pBot + 24} ${f2(cx - H - 36)},${f2(a.kneeY + 34)} ${f2(cx - H - 40)},${f2(a.ankleY - 22)} Q${cx},${f2(a.ankleY - 4)} ${f2(cx + H + 40)},${f2(a.ankleY - 22)} C${f2(cx + H + 36)},${f2(a.kneeY + 34)} ${f2(cx + H + 18)},${pBot + 24} ${f2(cx + W + 1)},${pTop + 2} Z`}
                fill={bottomMat.base}
                stroke={bottomMat.ink}
                strokeWidth={sw}
              />
              <path d={`M${f2(cx - H - 24)},${f2(a.kneeY)} Q${cx},${f2(a.kneeY + 14)} ${f2(cx + H + 24)},${f2(a.kneeY)}`} fill="none" stroke={bottomAccentMat.base} strokeWidth={sw * 1.6} />
              <path d={`M${f2(cx - H - 36)},${f2(a.ankleY - 38)} Q${cx},${f2(a.ankleY - 22)} ${f2(cx + H + 36)},${f2(a.ankleY - 38)}`} fill="none" stroke={bottomAccentMat.highlight} strokeWidth={sw * 1.8} />
            </g>
          )}
          {bottomId === 'saia_xadrez_correntes' && (
            <g>
              <path
                d={`M${f2(cx - W - 1)},${pTop + 2} C${f2(cx - H - 8)},${pTop + 30} ${f2(cx - H - 15)},${pBot + 28} ${f2(cx - H - 20)},${pBot + 54} Q${cx},${pBot + 64} ${f2(cx + H + 20)},${pBot + 54} C${f2(cx + H + 15)},${pBot + 28} ${f2(cx + H + 8)},${pTop + 30} ${f2(cx + W + 1)},${pTop + 2} Z`}
                fill={bottomMat.base}
                stroke={bottomMat.ink}
                strokeWidth={sw}
              />
              <path d={`M${f2(cx - H - 10)},${pBot + 16} Q${cx},${pBot + 24} ${f2(cx + H + 10)},${pBot + 16} M${f2(cx - H - 16)},${pBot + 38} Q${cx},${pBot + 46} ${f2(cx + H + 16)},${pBot + 38}`} fill="none" stroke={bottomAccentMat.base} strokeWidth={sw * 0.9} opacity="0.75" />
              <path d={`M${f2(cx - W + 4)},${pTop + 10} Q${f2(cx - H * 0.4)},${pBot + 14} ${f2(cx - H - 8)},${pBot + 24}`} fill="none" stroke="#cbd5e1" strokeWidth={sw * 1.0} strokeDasharray="2.5 2" />
            </g>
          )}
        </g>
      )}

      {/* Full-Piece Dress / Robe Lower Skirt */}
      {isFullDress && (
        <g transform={`rotate(${skirtSway} ${cx} ${pTop})`}>
          {outfitId === 'vestido_gotico' || outfitId === 'gotico' ? (
            <g>
              <path
                d={`M${f2(cx - W - 1)},${pTop} C${f2(cx - H - 14)},${pBot + 18} ${f2(cx - H - 28)},${f2(a.kneeY + 10)} ${f2(cx - H - 32)},${f2(a.kneeY + 34)} Q${cx},${f2(a.kneeY + 46)} ${f2(cx + H + 32)},${f2(a.kneeY + 34)} C${f2(cx + H + 28)},${f2(a.kneeY + 10)} ${f2(cx + H + 14)},${pBot + 18} ${f2(cx + W + 1)},${pTop} Z`}
                fill={outfitMat.base}
                stroke={outfitMat.ink}
                strokeWidth={sw}
              />
              {/* Lace / ruffle tier */}
              <path
                d={`M${f2(cx - H - 30)},${f2(a.kneeY + 24)} Q${cx},${f2(a.kneeY + 36)} ${f2(cx + H + 30)},${f2(a.kneeY + 24)}`}
                fill="none"
                stroke={outfitAcc.highlight}
                strokeWidth={sw * 1.2}
                strokeDasharray="4 3"
              />
            </g>
          ) : outfitId === 'vestido_longo' || outfitId === 'mago' || outfitId === 'realeza' ? (
            <path
              d={`M${f2(cx - W - 1)},${pTop} C${f2(cx - H - 10)},${pBot + 36} ${f2(cx - H - 24)},${f2(a.ankleY - 40)} ${f2(cx - H - 28)},${f2(a.ankleY - 12)} Q${cx},${f2(a.ankleY + 4)} ${f2(cx + H + 28)},${f2(a.ankleY - 12)} C${f2(cx + H + 24)},${f2(a.ankleY - 40)} ${f2(cx + H + 10)},${pBot + 36} ${f2(cx + W + 1)},${pTop} Z`}
              fill={outfitMat.base}
              stroke={outfitMat.ink}
              strokeWidth={sw}
            />
          ) : (
            <path
              d={`M${f2(cx - W - 1)},${pTop} C${f2(cx - H - 8)},${pBot + 16} ${f2(cx - H - 18)},${f2(a.kneeY - 26)} ${f2(cx - H - 22)},${f2(a.kneeY - 4)} Q${cx},${f2(a.kneeY + 8)} ${f2(cx + H + 22)},${f2(a.kneeY - 4)} C${f2(cx + H + 18)},${f2(a.kneeY - 26)} ${f2(cx + H + 8)},${pBot + 16} ${f2(cx + W + 1)},${pTop} Z`}
              fill={outfitMat.base}
              stroke={outfitMat.ink}
              strokeWidth={sw}
            />
          )}
        </g>
      )}

      {/* Curved waistband */}
      {bottomId !== 'nenhum' && !isFullDress && (
        <path
          d={`M${f2(cx - W - 1.5)},${wy - 4} Q${cx},${wy + 1} ${f2(cx + W + 1.5)},${wy - 4} L${f2(cx + W + 2)},${wy + 4} Q${cx},${wy + 9} ${f2(cx - W - 2)},${wy + 4} Z`}
          fill={bottomAccentMat.base}
          stroke={baseMat.ink}
          strokeWidth={sw * 0.85}
        />
      )}

      {/* Waist Belts (cinto_classico, cinto_tachas) */}
      {(c.beltStyle === 'cinto_classico' || c.beltStyle === 'cinto_tachas') && (
        <g>
          <path
            d={`M${f2(cx - W - 2.5)},${wy - 4} Q${cx},${wy + 2} ${f2(cx + W + 2.5)},${wy - 4} L${f2(cx + W + 3)},${wy + 5} Q${cx},${wy + 11} ${f2(cx - W - 3)},${wy + 5} Z`}
            fill={beltMat.base}
            stroke={beltMat.ink}
            strokeWidth={sw * 0.9}
          />
          <rect x={cx - 5.5} y={wy - 1.5} width="11" height="8.5" rx="1.6" fill="#EAB308" stroke={beltMat.ink} strokeWidth={sw * 0.72} />
          {c.beltStyle === 'cinto_tachas' && (
            <g fill="#E2E8F0" stroke={beltMat.ink} strokeWidth="0.6">
              {[-0.7, -0.42, 0.42, 0.7].map((t) => (
                <circle key={t} cx={f2(cx + t * W)} cy={wy + 3.5} r="1.8" />
              ))}
            </g>
          )}
        </g>
      )}
    </g>
  );
}

/* ============================================================
 * Articulated Arm (shoulder -> upperArm -> elbow -> forearm -> wrist -> hand)
 * ============================================================ */

export function renderArticulatedArm(ctx: FullBodyRenderCtx, side: 'left' | 'right') {
  const { c, skin, sw, shadowScale } = ctx;
  const a = computeAvatarAnatomy(c);
  const pose = normalizeRigPose(ctx.pose ?? c.rigPose);
  const { gloveMat, outerMat, outfitMat } = resolveMaterials(c);
  const tag = side === 'left' ? 'l' : 'r';
  const shoulder = side === 'left' ? a.JOINTS.leftShoulder : a.JOINTS.rightShoulder;
  const upperDeg = side === 'left' ? pose.joints.leftUpperArm : pose.joints.rightUpperArm;
  const lowerDeg = side === 'left' ? pose.joints.leftForearm : pose.joints.rightForearm;
  const handDeg = side === 'left' ? pose.joints.leftHand : pose.joints.rightHand;
  const gesture = side === 'left' ? pose.handGestures.left : pose.handGestures.right;
  const handScale = Math.max(0.78, Math.min(1.26, c.handSize ?? 1));
  const thumbSide = side === 'left' ? 1 : -1;

  const outerId = c.outerwear || 'nenhum';
  const outfitId = c.outfit || 'nenhum';
  const hasOuterSleeves = LONG_OUTER_SLEEVES.has(outerId);
  const isLongSleeve = !SLEEVELESS_OUTFITS.has(outfitId) && LONG_SLEEVE_OUTFITS.has(outfitId);
  const isShortSleeve = !SLEEVELESS_OUTFITS.has(outfitId) && !isLongSleeve;
  const isOversizedSleeve = outfitId === 'camiseta_oversized' || outfitId === 'sueter' || outerId === 'kimono_haori';

  const gloveId = c.gloves || 'nenhuma';
  const hasGlove = gloveId === 'curtas' || gloveId === 'longas' || gloveId === 'sem_dedos';
  const hasLongGlove = gloveId === 'longas';
  const isFingerless = gloveId === 'sem_dedos';

  const upperMat = hasOuterSleeves ? outerMat : isLongSleeve ? outfitMat : null;
  const foreMat = hasOuterSleeves ? outerMat : isLongSleeve ? outfitMat : hasLongGlove ? gloveMat : null;
  const sleeveInflate = upperMat ? (isOversizedSleeve ? 2.8 : 1.4) : 0;
  const foreInflate = foreMat ? (isOversizedSleeve ? 3.2 : hasLongGlove ? 0.6 : 1.4) : 0;
  const cuffFlare = outerId === 'kimono_haori' || outfitId === 'kimono' || outfitId === 'hanfu_fluido' || outfitId === 'agbada' || outfitId === 'abaya_fluida' ? 6.5 : 0;
  const armProsthetic = side === 'left' ? c.prostheticLeftArm : c.prostheticRightArm;
  const hasArmProsthetic = Boolean(armProsthetic && armProsthetic !== 'nenhuma');
  const prosthFill = armProsthetic === 'steampunk' ? '#b45309' : armProsthetic === 'esportiva' ? '#18181b' : (c.prostheticColor || '#94a3b8');
  const prosthAcc = armProsthetic === 'steampunk' ? '#facc15' : armProsthetic === 'esportiva' ? '#ef4444' : '#38bdf8';

  const upperFill = upperMat ? upperMat.base : skin.base;
  const upperInk = upperMat ? upperMat.ink : skin.ink;
  const foreFill = hasArmProsthetic ? prosthFill : foreMat ? foreMat.base : skin.base;
  const foreInk = hasArmProsthetic ? '#1e293b' : foreMat ? foreMat.ink : skin.ink;
  const handFill = hasArmProsthetic ? prosthFill : hasGlove && !isFingerless ? gloveMat.base : skin.base;
  const handInk = hasArmProsthetic ? '#1e293b' : hasGlove && !isFingerless ? gloveMat.ink : skin.ink;
  const seamlessWrist = !hasGlove && !foreMat;
  const handPaths = getHandPaths(gesture);

  return (
    <g
      key={side}
      id={`rig-arm-upper-${tag}`}
      data-rig-bone={`arm_upper_${tag}`}
      data-pivot-x={f2(shoulder.x)}
      data-pivot-y={f2(shoulder.y)}
      data-export-part="body_skin"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={`translate(${f2(shoulder.x)},${f2(shoulder.y)}) rotate(${upperDeg})`}
    >
      {/* 1. Upper Arm */}
      <path d={localUpperArmPath(a, sleeveInflate)} fill={upperFill} stroke="none" />
      {shadowScale > 0.08 && (
        <path
          d={
            side === 'left'
              ? `M${f2((a.deltoidR + sleeveInflate) * 0.55)},6 C${f2(a.upperArmHalf + sleeveInflate + 0.3)},${f2(a.upperArmLen * 0.45)} ${f2(a.elbowHalf + sleeveInflate)},${f2(a.upperArmLen * 0.85)} ${f2(a.elbowHalf + sleeveInflate)},${f2(a.upperArmLen)} L${f2(a.elbowHalf + sleeveInflate - 3.2)},${f2(a.upperArmLen)} C${f2(a.upperArmHalf + sleeveInflate - 3.2)},${f2(a.upperArmLen * 0.45)} ${f2((a.deltoidR + sleeveInflate) * 0.2)},10 ${f2((a.deltoidR + sleeveInflate) * 0.55)},6 Z`
              : `M${f2(-(a.deltoidR + sleeveInflate) * 0.55)},6 C${f2(-(a.upperArmHalf + sleeveInflate) - 0.3)},${f2(a.upperArmLen * 0.45)} ${f2(-(a.elbowHalf + sleeveInflate))},${f2(a.upperArmLen * 0.85)} ${f2(-(a.elbowHalf + sleeveInflate))},${f2(a.upperArmLen)} L${f2(-(a.elbowHalf + sleeveInflate) + 3.2)},${f2(a.upperArmLen)} C${f2(-(a.upperArmHalf + sleeveInflate) + 3.2)},${f2(a.upperArmLen * 0.45)} ${f2(-(a.deltoidR + sleeveInflate) * 0.2)},10 ${f2(-(a.deltoidR + sleeveInflate) * 0.55)},6 Z`
          }
          fill={upperMat ? upperMat.shade : skin.midShade}
          opacity={Math.min(0.45, 0.28 * shadowScale)}
        />
      )}
      <path d={localUpperArmStrokePath(a, side, sleeveInflate)} fill="none" stroke={upperInk} strokeWidth={sw} />

      {/* Short sleeve overlay */}
      {!upperMat && isShortSleeve && (
        <g>
          {shadowScale > 0.08 && (
            <path
              d={`M${f2(-a.upperArmHalf - 0.5)},${f2(a.upperArmLen * 0.52)} Q0,${f2(a.upperArmLen * 0.52 + 5)} ${f2(a.upperArmHalf + 0.5)},${f2(a.upperArmLen * 0.52)} L${f2(a.upperArmHalf)},${f2(a.upperArmLen * 0.52 + 7)} Q0,${f2(a.upperArmLen * 0.52 + 11)} ${f2(-a.upperArmHalf)},${f2(a.upperArmLen * 0.52 + 7)} Z`}
              fill={skin.midShade}
              opacity={Math.min(0.42, 0.3 * shadowScale)}
              stroke="none"
            />
          )}
          <path d={localShortSleevePath(a, outfitId === 'camiseta_oversized' ? 2.8 : 0)} fill={outfitMat.base} stroke="none" />
          <path d={localShortSleeveStrokePath(a, side, outfitId === 'camiseta_oversized' ? 2.8 : 0)} fill="none" stroke={outfitMat.ink} strokeWidth={sw} />
        </g>
      )}

      {/* 2. Nested Forearm Bone (origin = elbow pivot (0, a.upperArmLen)) */}
      <g
        id={`rig-arm-lower-${tag}`}
        data-rig-bone={`arm_lower_${tag}`}
        data-pivot-x="0"
        data-pivot-y={f2(a.upperArmLen)}
        transform={`translate(0,${f2(a.upperArmLen)}) rotate(${lowerDeg})`}
      >
        <path d={localForearmPath(a, foreInflate, cuffFlare)} fill={foreFill} stroke="none" />
        {shadowScale > 0.08 && (
          <path
            d={
              side === 'left'
                ? `M${f2(a.elbowHalf + foreInflate - 0.3)},0 C${f2(a.forearmHalf + foreInflate + 0.4)},${f2(a.forearmLen * 0.25)} ${f2(a.wristHalf + foreInflate + 0.5)},${f2(a.forearmLen * 0.7)} ${f2(a.wristHalf + foreInflate)},${f2(a.forearmLen)} L${f2(a.wristHalf + foreInflate - 2.6)},${f2(a.forearmLen)} C${f2(a.forearmHalf + foreInflate - 2.6)},${f2(a.forearmLen * 0.25)} ${f2(a.elbowHalf + foreInflate - 3.2)},2 ${f2(a.elbowHalf + foreInflate - 0.3)},0 Z`
                : `M${f2(-(a.elbowHalf + foreInflate) + 0.3)},0 C${f2(-(a.forearmHalf + foreInflate) - 0.4)},${f2(a.forearmLen * 0.25)} ${f2(-(a.wristHalf + foreInflate) - 0.5)},${f2(a.forearmLen * 0.7)} ${f2(-(a.wristHalf + foreInflate))},${f2(a.forearmLen)} L${f2(-(a.wristHalf + foreInflate) + 2.6)},${f2(a.forearmLen)} C${f2(-(a.forearmHalf + foreInflate) + 2.6)},${f2(a.forearmLen * 0.25)} ${f2(-(a.elbowHalf + foreInflate) + 3.2)},2 ${f2(-(a.elbowHalf + foreInflate) + 0.3)},0 Z`
            }
            fill={foreMat ? foreMat.shade : skin.midShade}
            opacity={Math.min(0.45, 0.28 * shadowScale)}
          />
        )}
        <path d={localForearmStrokePath(a, foreInflate, cuffFlare)} fill="none" stroke={foreInk} strokeWidth={sw} />
        {hasArmProsthetic && (
          <g stroke="#1e293b" strokeWidth={sw * 0.75}>
            <circle cx="0" cy="0" r="4.8" fill={prosthAcc} />
            <line x1={f2(-a.forearmHalf)} y1={f2(a.forearmLen * 0.35)} x2={f2(a.forearmHalf)} y2={f2(a.forearmLen * 0.35)} />
            <line x1={f2(-a.wristHalf)} y1={f2(a.forearmLen * 0.72)} x2={f2(a.wristHalf)} y2={f2(a.forearmLen * 0.72)} />
            <circle cx="0" cy={f2(a.forearmLen * 0.52)} r="2.2" fill={prosthAcc} />
          </g>
        )}
        {!foreMat && !hasArmProsthetic && c.faceMark === 'vitiligo_corpo' && (
          <g fill="#f8e7d6" opacity="0.62" stroke="none">
            <ellipse cx={side === 'left' ? -1.5 : 1.5} cy={f2(a.forearmLen * 0.42)} rx="4.2" ry="9" />
            <ellipse cx={side === 'left' ? 1.2 : -1.2} cy={f2(a.forearmLen * 0.78)} rx="3.4" ry="6" />
          </g>
        )}
        {!foreMat && !hasArmProsthetic && c.faceMark === 'henna_mehndi' && (
          <g fill="none" stroke={c.faceMarkColor || '#7c2d12'} strokeWidth="0.95" opacity="0.72" strokeLinecap="round">
            <path d={`M0,${f2(a.forearmLen * 0.56)} Q-4,${f2(a.forearmLen * 0.68)} 0,${f2(a.forearmLen * 0.8)} Q4,${f2(a.forearmLen * 0.68)} 0,${f2(a.forearmLen * 0.56)} Z`} />
            <path d={`M-3.5,${f2(a.forearmLen * 0.86)} L0,${f2(a.forearmLen * 0.96)} L3.5,${f2(a.forearmLen * 0.86)}`} />
          </g>
        )}
        {!foreMat && !hasArmProsthetic && c.faceMark === 'grafismo_indigena' && (
          <g fill="none" stroke={c.faceMarkColor || '#991b1b'} strokeWidth="1.25" opacity="0.82" strokeLinecap="round">
            <path d={`M${f2(-a.forearmHalf + 1)},${f2(a.forearmLen * 0.34)} L${f2(a.forearmHalf - 1)},${f2(a.forearmLen * 0.34)} M${f2(-a.forearmHalf + 1)},${f2(a.forearmLen * 0.44)} L0,${f2(a.forearmLen * 0.52)} L${f2(a.forearmHalf - 1)},${f2(a.forearmLen * 0.44)}`} />
          </g>
        )}
        {/* Smooth outer elbow contour arc when bending elbow > 32° so >100° bends never leave a stroke gap */}
        {Math.abs(lowerDeg) > 32 && (
          <path
            d={`M${f2(-(a.elbowHalf + foreInflate))},0 C${f2(-(a.elbowHalf + foreInflate))},${f2(-(a.elbowHalf + foreInflate) * 1.15)} ${f2(a.elbowHalf + foreInflate)},${f2(-(a.elbowHalf + foreInflate) * 1.15)} ${f2(a.elbowHalf + foreInflate)},0`}
            fill="none"
            stroke={foreInk}
            strokeWidth={sw}
          />
        )}
        {foreMat && (
          <path
            d={`M${f2(-(a.wristHalf + foreInflate + cuffFlare) - 0.4)},${f2(a.forearmLen)} Q0,${f2(a.forearmLen + 2.8)} ${f2(a.wristHalf + foreInflate + cuffFlare + 0.4)},${f2(a.forearmLen)}`}
            fill="none"
            stroke={foreInk}
            strokeWidth={sw}
          />
        )}

        {/* 3. Nested Hand Bone (origin = wrist pivot (0, a.forearmLen - 1)) */}
        <g
          id={`rig-hand-${tag}`}
          data-rig-bone={`hand_${tag}`}
          data-pivot-x="0"
          data-pivot-y={f2(a.forearmLen)}
          transform={`translate(0,${f2(a.forearmLen - 1)}) rotate(${handDeg}) scale(${f2(handScale * thumbSide)},${f2(handScale)})`}
        >
          <path d={handPaths.fill} fill={handFill} stroke="none" />
          {/* Fingerless glove palm band */}
          {isFingerless && (
            <path d="M-5.2,0 L5.2,0 L6.2,12.5 Q0,14.5 -6.2,12.5 Z" fill={gloveMat.base} stroke={gloveMat.ink} strokeWidth={(sw * 0.85) / handScale} />
          )}
          <path
            d={seamlessWrist ? handPaths.openStroke : handPaths.fill}
            fill="none"
            stroke={handInk}
            strokeWidth={sw / handScale}
          />
        </g>
      </g>
    </g>
  );
}

/* ============================================================
 * Front Outerwear, Capes, Overalls Straps & Chest Harness (inside rig-torso)
 * ============================================================ */

function buildOuterwearPath(a: AvatarAnatomy, long: boolean): string {
  const cx = a.cx;
  const n = a.neckHalfW;
  const sH = a.shoulderHalfW + 2.5;
  const ch = a.chestHalfW + 5;
  const W = a.waistHalfW + 6;
  const H = a.hipHalfW;
  const hemY = long ? a.kneeY - 8 : a.hipJointY;
  const hemHalf = long ? H + 22 : H + 6;
  const left: CubicSeg[] = [
    { p0: [cx - n - 4, a.neckBaseY - 2], c1: [cx - n - 14, a.neckBaseY + 4], c2: [cx - sH + 12, a.shoulderY - 9], p1: [cx - sH + 2, a.shoulderY - 5] },
    { p0: [cx - sH + 2, a.shoulderY - 5], c1: [cx - sH - 3, a.shoulderY + 5], c2: [cx - ch - 1, a.chestY - 10], p1: [cx - ch, a.chestY + 4] },
    { p0: [cx - ch, a.chestY + 4], c1: [cx - ch, a.chestY + 26], c2: [cx - W - 1, a.waistY - 14], p1: [cx - W, a.waistY] },
    { p0: [cx - W, a.waistY], c1: [cx - W - 2, a.waistY + (hemY - a.waistY) * 0.4], c2: [cx - hemHalf + 2, hemY - (hemY - a.waistY) * 0.25], p1: [cx - hemHalf, hemY] },
  ];
  const right = reverseSegs(mirrorSegs(left, cx));
  const hemEnd = right[0].p0;
  return `${segsToPath(left)} Q${cx},${f2(hemY + 6)} ${f2(hemEnd[0])},${f2(hemEnd[1])} ${segsToPath(right, false)} Q${cx},${f2(a.neckBaseY + 28)} ${f2(left[0].p0[0])},${f2(left[0].p0[1])} Z`;
}

export function renderTorsoOuterwearAndHarness(ctx: FullBodyRenderCtx) {
  const { c, sw, shadowScale } = ctx;
  const a = computeAvatarAnatomy(c);
  const cx = a.cx;
  const { outerMat, outerAcc, beltMat, bottomMat } = resolveMaterials(c);
  const outerId = c.outerwear || 'nenhum';
  const longCoat =
    outerId === 'sobretudo' ||
    outerId === 'capa_longa' ||
    outerId === 'cardiga' ||
    outerId === 'casaco_vitoriano' ||
    outerId === 'casaco_steampunk';
  const isOpenFront =
    outerId === 'sobretudo' ||
    outerId === 'cardiga' ||
    outerId === 'colete' ||
    outerId === 'colete_patches' ||
    outerId === 'blazer_fraque' ||
    outerId === 'jaqueta_jeans' ||
    outerId === 'moletom_aberto' ||
    outerId === 'kimono_haori' ||
    outerId === 'jaqueta_tatica_modular' ||
    outerId === 'casaco_vitoriano' ||
    outerId === 'casaco_steampunk';

  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Overalls / Jardineira bib & straps */}
      {c.bottomOutfit === 'jardineira' && (
        <g stroke={bottomMat.ink} strokeWidth={sw}>
          <path d={`M${f2(cx - a.waistHalfW + 4)},${a.waistY} L${f2(cx - a.chestHalfW * 0.65)},${a.chestY - 6} L${f2(cx + a.chestHalfW * 0.65)},${a.chestY - 6} L${f2(cx + a.waistHalfW - 4)},${a.waistY} Z`} fill={bottomMat.base} />
          <path d={`M${f2(cx - a.chestHalfW * 0.62)},${a.chestY - 6} L${f2(cx - a.neckHalfW - 10)},${a.shoulderY - 2} L${f2(cx - a.neckHalfW - 3)},${a.shoulderY - 2} L${f2(cx - a.chestHalfW * 0.42)},${a.chestY - 6} Z`} fill={bottomMat.base} />
          <path d={`M${f2(cx + a.chestHalfW * 0.62)},${a.chestY - 6} L${f2(cx + a.neckHalfW + 10)},${a.shoulderY - 2} L${f2(cx + a.neckHalfW + 3)},${a.shoulderY - 2} L${f2(cx + a.chestHalfW * 0.42)},${a.chestY - 6} Z`} fill={bottomMat.base} />
          <circle cx={f2(cx - a.chestHalfW * 0.52)} cy={a.chestY - 2} r="2.1" fill="#EAB308" strokeWidth={sw * 0.6} />
          <circle cx={f2(cx + a.chestHalfW * 0.52)} cy={a.chestY - 2} r="2.1" fill="#EAB308" strokeWidth={sw * 0.6} />
        </g>
      )}

      {/* Chest Harness (arnes_peitoral) */}
      {c.beltStyle === 'arnes_peitoral' && (
        <g stroke={beltMat.ink} strokeWidth={sw * 0.88} fill={beltMat.base}>
          <path d={`M${f2(cx - a.chestHalfW - 1)},${a.chestY + 12} Q${cx},${a.chestY + 18} ${f2(cx + a.chestHalfW + 1)},${a.chestY + 12} L${f2(cx + a.chestHalfW + 1)},${a.chestY + 19} Q${cx},${a.chestY + 25} ${f2(cx - a.chestHalfW - 1)},${a.chestY + 19} Z`} />
          <path d={`M${f2(cx - a.neckHalfW - 10)},${a.shoulderY - 2} L${f2(cx - a.waistHalfW * 0.48)},${a.waistY + 2} L${f2(cx - a.waistHalfW * 0.25)},${a.waistY + 2} L${f2(cx - a.neckHalfW - 3)},${a.shoulderY - 2} Z`} />
          <path d={`M${f2(cx + a.neckHalfW + 10)},${a.shoulderY - 2} L${f2(cx + a.waistHalfW * 0.48)},${a.waistY + 2} L${f2(cx + a.waistHalfW * 0.25)},${a.waistY + 2} L${f2(cx + a.neckHalfW + 3)},${a.shoulderY - 2} Z`} />
          <circle cx={cx} cy={a.chestY + 18} r="4.5" fill="none" stroke="#E2E8F0" strokeWidth={sw * 0.9} />
        </g>
      )}

      {/* Outerwear Front Layer */}
      {outerId !== 'nenhum' && (
        <g data-export-part="body_skin">
          {outerId === 'capa_curta' || outerId === 'capa_longa' ? (
            <g>
              <path
                d={`M${f2(cx - a.neckHalfW - 4)},${a.neckBaseY - 2} Q${cx},${a.neckBaseY + 14} ${f2(cx + a.neckHalfW + 4)},${a.neckBaseY - 2} C${f2(cx + a.shoulderHalfW + 8)},${a.shoulderY + 8} ${f2(cx + a.shoulderHalfW + 12)},${a.chestY + 12} ${f2(cx + a.chestHalfW + 10)},${a.chestY + 26} Q${cx},${a.chestY + 4} ${f2(cx - a.chestHalfW - 10)},${a.chestY + 26} C${f2(cx - a.shoulderHalfW - 12)},${a.chestY + 12} ${f2(cx - a.shoulderHalfW - 8)},${a.shoulderY + 8} ${f2(cx - a.neckHalfW - 4)},${a.neckBaseY - 2} Z`}
                fill={outerMat.base}
                stroke={outerMat.ink}
                strokeWidth={sw}
              />
              <circle cx={cx} cy={a.neckBaseY + 10} r="4.2" fill="#EAB308" stroke={outerMat.ink} strokeWidth={sw * 0.75} />
            </g>
          ) : outerId === 'armadura_leve' ? (
            <g stroke={outerMat.ink} strokeWidth={sw}>
              <path d={`M${f2(cx - a.chestHalfW - 2)},${a.chestY - 8} L${f2(cx - a.shoulderHalfW - 6)},${a.shoulderY - 2} Q${f2(cx - a.shoulderHalfW + 6)},${a.shoulderY - 12} ${f2(cx - a.neckHalfW - 4)},${a.neckBaseY + 2} L${f2(cx - 8)},${a.chestY + 8} Z`} fill={outerMat.base} />
              <path d={`M${f2(cx + a.chestHalfW + 2)},${a.chestY - 8} L${f2(cx + a.shoulderHalfW + 6)},${a.shoulderY - 2} Q${f2(cx + a.shoulderHalfW - 6)},${a.shoulderY - 12} ${f2(cx + a.neckHalfW + 4)},${a.neckBaseY + 2} L${f2(cx + 8)},${a.chestY + 8} Z`} fill={outerMat.base} />
              <path d={`M${f2(cx - a.chestHalfW + 2)},${a.chestY - 4} L${cx},${a.chestY + 28} L${f2(cx + a.chestHalfW - 2)},${a.chestY - 4} L${f2(cx + a.waistHalfW)},${a.waistY + 2} L${cx},${a.waistY + 10} L${f2(cx - a.waistHalfW)},${a.waistY + 2} Z`} fill={outerAcc.base} />
            </g>
          ) : (
            <g>
              <path d={buildOuterwearPath(a, longCoat)} fill={outerMat.base} stroke={outerMat.ink} strokeWidth={sw} />
              {/* Open front inner panel reveal / lapels */}
              {isOpenFront && (
                <g>
                  <path
                    d={`M${f2(cx - a.neckHalfW - 2)},${a.neckBaseY + 2} L${f2(cx - 11)},${a.chestY + 10} L${f2(cx - 12)},${f2(longCoat ? a.kneeY - 8 : a.hipJointY)} L${f2(cx + 12)},${f2(longCoat ? a.kneeY - 8 : a.hipJointY)} L${f2(cx + 11)},${a.chestY + 10} L${f2(cx + a.neckHalfW + 2)},${a.neckBaseY + 2} Z`}
                    fill={outerAcc.deep}
                    opacity="0.22"
                    stroke="none"
                  />
                  <path
                    d={`M${f2(cx - a.neckHalfW - 2)},${a.neckBaseY + 2} L${f2(cx - 11)},${a.chestY + 12} L${f2(cx - 12)},${f2(longCoat ? a.kneeY - 8 : a.hipJointY)} M${f2(cx + a.neckHalfW + 2)},${a.neckBaseY + 2} L${f2(cx + 11)},${a.chestY + 12} L${f2(cx + 12)},${f2(longCoat ? a.kneeY - 8 : a.hipJointY)}`}
                    fill="none"
                    stroke={outerMat.ink}
                    strokeWidth={sw * 0.92}
                  />
                  {(outerId === 'sobretudo' || outerId === 'blazer_fraque' || outerId === 'jaqueta_jeans') && (
                    <g fill={outerAcc.base} stroke={outerMat.ink} strokeWidth={sw * 0.85}>
                      <polygon points={`${cx - a.neckHalfW - 2},${a.neckBaseY + 2} ${cx - 26},${a.chestY - 2} ${cx - 11},${a.chestY + 12}`} />
                      <polygon points={`${cx + a.neckHalfW + 2},${a.neckBaseY + 2} ${cx + 26},${a.chestY - 2} ${cx + 11},${a.chestY + 12}`} />
                    </g>
                  )}
                  {outerId === 'jaqueta_jeans' && (
                    <g stroke={outerMat.ink} strokeWidth={sw * 0.72}>
                      <rect x={cx - 27} y={a.chestY + 12} width="11" height="11" rx="1.5" fill={outerMat.shade} />
                      <rect x={cx + 16} y={a.chestY + 12} width="11" height="11" rx="1.5" fill={outerMat.shade} />
                      <circle cx={cx - 14} cy={a.chestY + 28} r="1.6" fill="#eab308" stroke="none" />
                      <circle cx={cx - 14} cy={a.waistY - 12} r="1.6" fill="#eab308" stroke="none" />
                      <circle cx={cx + 14} cy={a.chestY + 28} r="1.6" fill="#eab308" stroke="none" />
                      <circle cx={cx + 14} cy={a.waistY - 12} r="1.6" fill="#eab308" stroke="none" />
                    </g>
                  )}
                  {outerId === 'blazer_fraque' && (
                    <polygon points={`${cx + 16},${a.chestY + 14} ${cx + 24},${a.chestY + 14} ${cx + 21},${a.chestY + 10}`} fill="#ffffff" stroke={outerMat.ink} strokeWidth={sw * 0.6} />
                  )}
                </g>
              )}
              {/* Biker leather jacket asymmetric zipper & lapels */}
              {outerId === 'jaqueta_couro' && (
                <g>
                  <path d={`M${cx - 8},${a.neckBaseY + 12} L${cx + 6},${a.hipJointY - 2}`} stroke={outerAcc.highlight} strokeWidth={sw * 0.95} />
                  <polygon points={`${cx - a.neckHalfW - 2},${a.neckBaseY + 2} ${cx - 24},${a.chestY} ${cx - 6},${a.chestY + 14}`} fill={outerMat.shade} stroke={outerMat.ink} strokeWidth={sw * 0.85} />
                  <polygon points={`${cx + a.neckHalfW + 2},${a.neckBaseY + 2} ${cx + 26},${a.chestY - 2} ${cx + 4},${a.chestY + 14}`} fill={outerMat.shade} stroke={outerMat.ink} strokeWidth={sw * 0.85} />
                </g>
              )}
              {/* Bomber striped ribbed hem */}
              {outerId === 'bomber' && (
                <path
                  d={`M${f2(cx - a.hipHalfW - 4)},${a.hipJointY - 8} Q${cx},${a.hipJointY - 2} ${f2(cx + a.hipHalfW + 4)},${a.hipJointY - 8} L${f2(cx + a.hipHalfW + 5)},${a.hipJointY} Q${cx},${a.hipJointY + 6} ${f2(cx - a.hipHalfW - 5)},${a.hipJointY} Z`}
                  fill={outerAcc.base}
                  stroke={outerMat.ink}
                  strokeWidth={sw * 0.9}
                />
              )}
              {/* Techwear / Cyberpunk modular jacket */}
              {outerId === 'jaqueta_tatica_modular' && (
                <g stroke={outerMat.ink} strokeWidth={sw * 0.8}>
                  <path d={`M${f2(cx - a.neckHalfW - 5)},${a.neckBaseY - 12} L${f2(cx + a.neckHalfW + 5)},${a.neckBaseY - 12} L${f2(cx + a.neckHalfW + 8)},${a.neckBaseY + 6} L${f2(cx - a.neckHalfW - 8)},${a.neckBaseY + 6} Z`} fill={outerMat.deep} />
                  <rect x={cx - 28} y={a.chestY + 10} width="12" height="16" rx="2" fill={outerAcc.base} />
                  <rect x={cx + 16} y={a.chestY + 10} width="12" height="16" rx="2" fill={outerAcc.base} />
                  <path d={`M${cx - 24},${a.waistY - 4} L${cx + 24},${a.waistY - 4}`} stroke={outerAcc.highlight} strokeWidth={sw * 1.15} />
                </g>
              )}
              {/* Punk vest with patches & chains */}
              {outerId === 'colete_patches' && (
                <g stroke={outerMat.ink} strokeWidth={sw * 0.75}>
                  <rect x={cx - 26} y={a.chestY + 12} width="11" height="9" rx="1" fill={outerAcc.base} />
                  <polygon points={`${cx + 18},${a.chestY + 12} ${cx + 27},${a.chestY + 16} ${cx + 23},${a.chestY + 25} ${cx + 15},${a.chestY + 22}`} fill={outerAcc.highlight} />
                  <path d={`M${cx - 22},${a.waistY - 10} Q${cx - 12},${a.waistY + 4} ${cx - 4},${a.waistY - 8}`} fill="none" stroke="#cbd5e1" strokeWidth={sw * 0.95} strokeDasharray="2.5 2" />
                </g>
              )}
              {/* Structured Victorian long coat */}
              {outerId === 'casaco_vitoriano' && (
                <g stroke={outerMat.ink} strokeWidth={sw * 0.85}>
                  <path d={`M${f2(cx - a.neckHalfW - 8)},${a.neckBaseY - 14} L${f2(cx - 12)},${a.chestY + 10} L${f2(cx - 26)},${a.chestY - 2} Z M${f2(cx + a.neckHalfW + 8)},${a.neckBaseY - 14} L${f2(cx + 12)},${a.chestY + 10} L${f2(cx + 26)},${a.chestY - 2} Z`} fill={outerMat.deep} />
                  {[0, 14, 28].map((dy, i) => (
                    <g key={i} fill={outerAcc.highlight}>
                      <circle cx={cx - 16} cy={a.chestY + 16 + dy} r="2" />
                      <circle cx={cx + 16} cy={a.chestY + 16 + dy} r="2" />
                    </g>
                  ))}
                </g>
              )}
              {/* Streetwear Varsity Jacket */}
              {outerId === 'jaqueta_varsity' && (
                <g stroke={outerMat.ink} strokeWidth={sw * 0.85}>
                  <path d={`M${f2(cx - a.hipHalfW - 4)},${a.hipJointY - 8} Q${cx},${a.hipJointY - 2} ${f2(cx + a.hipHalfW + 4)},${a.hipJointY - 8} L${f2(cx + a.hipHalfW + 5)},${a.hipJointY} Q${cx},${a.hipJointY + 6} ${f2(cx - a.hipHalfW - 5)},${a.hipJointY} Z`} fill={outerAcc.base} />
                  <line x1={cx} y1={a.neckBaseY + 6} x2={cx} y2={a.hipJointY - 2} stroke={outerAcc.highlight} strokeWidth={sw * 0.9} strokeDasharray="4 5" />
                  <circle cx={cx + 16} cy={a.chestY + 14} r="6.5" fill={outerAcc.highlight} />
                </g>
              )}
              {/* Steampunk double-breasted coat */}
              {outerId === 'casaco_steampunk' && (
                <g stroke={outerMat.ink} strokeWidth={sw * 0.8}>
                  <path d={`M${f2(cx - a.waistHalfW - 6)},${a.waistY - 4} L${f2(cx + a.waistHalfW + 6)},${a.waistY - 4} L${f2(cx + a.waistHalfW + 6)},${a.waistY + 6} L${f2(cx - a.waistHalfW - 6)},${a.waistY + 6} Z`} fill="#78350f" />
                  <rect x={cx - 5} y={a.waistY - 5} width="10" height="12" rx="2" fill="#eab308" />
                  {[0, 14, 28].map((dy, i) => (
                    <g key={i} fill="#facc15">
                      <circle cx={cx - 14} cy={a.chestY + 8 + dy} r="2.2" />
                      <circle cx={cx + 14} cy={a.chestY + 8 + dy} r="2.2" />
                    </g>
                  ))}
                </g>
              )}
              {/* Leather RPG armor with articulated pauldrons */}
              {outerId === 'armadura_couro_ombreiras' && (
                <g stroke={outerMat.ink} strokeWidth={sw * 0.9}>
                  <path d={`M${f2(cx - a.shoulderHalfW - 10)},${a.shoulderY + 12} C${f2(cx - a.shoulderHalfW - 8)},${a.shoulderY - 12} ${f2(cx - a.neckHalfW - 2)},${a.shoulderY - 10} ${f2(cx - a.neckHalfW + 2)},${a.shoulderY + 6} Z`} fill={outerAcc.base} />
                  <path d={`M${f2(cx + a.shoulderHalfW + 10)},${a.shoulderY + 12} C${f2(cx + a.shoulderHalfW + 8)},${a.shoulderY - 12} ${f2(cx + a.neckHalfW + 2)},${a.shoulderY - 10} ${f2(cx + a.neckHalfW - 2)},${a.shoulderY + 6} Z`} fill={outerAcc.base} />
                  <path d={`M${f2(cx - a.chestHalfW)},${a.chestY} L${f2(cx + a.chestHalfW)},${a.chestY} L${f2(cx + a.waistHalfW)},${a.waistY + 6} L${f2(cx - a.waistHalfW)},${a.waistY + 6} Z`} fill={outerMat.shade} />
                  <path d={`M${f2(cx - a.chestHalfW + 6)},${a.chestY + 10} L${f2(cx + a.chestHalfW - 6)},${a.chestY + 10} M${f2(cx - a.waistHalfW + 4)},${a.waistY - 4} L${f2(cx + a.waistHalfW - 4)},${a.waistY - 4}`} stroke={outerAcc.highlight} strokeWidth={sw * 0.9} />
                </g>
              )}
              <path
                d={`M${f2(cx - a.waistHalfW - 3)},${f2(a.waistY - 6)} Q${cx},${f2(a.waistY - 6 + 5 * shadowScale)} ${f2(cx + a.waistHalfW + 3)},${f2(a.waistY - 6)}`}
                fill="none"
                stroke={outerMat.shade}
                strokeWidth={sw * 0.85}
                opacity={0.45}
              />
            </g>
          )}
        </g>
      )}
    </g>
  );
}
