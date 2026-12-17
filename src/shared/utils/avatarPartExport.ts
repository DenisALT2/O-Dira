import type { CharacterAvatarConfig } from '../../core/types/vault';

export type AvatarExportPartGroup =
  | 'corpo'
  | 'rosto'
  | 'cabelo'
  | 'acessorios'
  | 'cena';

export interface AvatarExportPartDef {
  id: string;
  label: string;
  group: AvatarExportPartGroup;
  isActive: (c: CharacterAvatarConfig) => boolean;
}

export const AVATAR_EXPORT_GROUP_LABELS: Record<AvatarExportPartGroup, string> = {
  corpo: 'Corpo e Cabeça',
  rosto: 'Rosto e Expressão',
  cabelo: 'Cabelo',
  acessorios: 'Acessórios e Híbrido',
  cena: 'Cenário e Efeitos',
};

const notHidden = (c: CharacterAvatarConfig, key: string) => !c.hiddenParts?.[key];

export const AVATAR_EXPORT_PARTS: AvatarExportPartDef[] = [
  { id: 'head_base', label: 'Cabeça e Rosto', group: 'corpo', isActive: (c) => notHidden(c, 'head') },
  { id: 'ears', label: 'Orelhas', group: 'corpo', isActive: (c) => c.ears !== 'oculto' && notHidden(c, 'ears') },
  { id: 'body_skin', label: 'Tronco / Pele', group: 'corpo', isActive: (c) => notHidden(c, 'body') },

  { id: 'eyes', label: 'Olhos', group: 'rosto', isActive: (c) => notHidden(c, 'eyes') },
  { id: 'eyebrows', label: 'Sobrancelhas', group: 'rosto', isActive: (c) => c.eyebrows !== 'nenhuma' && notHidden(c, 'eyebrows') },
  { id: 'nose', label: 'Nariz', group: 'rosto', isActive: (c) => c.nose !== 'nenhum' && notHidden(c, 'nose') },
  { id: 'mouth', label: 'Boca', group: 'rosto', isActive: (c) => notHidden(c, 'mouth') },
  { id: 'facial_hair', label: 'Barba / Bigode', group: 'rosto', isActive: (c) => Boolean(c.facialHair && c.facialHair !== 'nenhum') && notHidden(c, 'facial_hair') },
  { id: 'face_marks', label: 'Maquiagem / Marcas', group: 'rosto', isActive: (c) => (Boolean(c.makeup && c.makeup !== 'nenhum') || c.faceMark !== 'nenhum' || Boolean(c.faceDetail && c.faceDetail !== 'nenhum') || Boolean(c.hybridMark && c.hybridMark !== 'nenhum')) },

  { id: 'hair_back', label: 'Cabelo Traseiro', group: 'cabelo', isActive: (c) => c.hairBack !== 'nenhum' && notHidden(c, 'hair_back') },
  { id: 'hair_side', label: 'Mechas Laterais', group: 'cabelo', isActive: (c) => c.hairSide !== 'nenhum' && notHidden(c, 'hair_side') },
  { id: 'hair_front', label: 'Franja', group: 'cabelo', isActive: (c) => c.hairFront !== 'nenhum' && notHidden(c, 'hair_front') },
  { id: 'hair_top', label: 'Topo / Ahoge', group: 'cabelo', isActive: (c) => (c.hairTop || c.hairAhoge) !== 'nenhum' && notHidden(c, 'hair_top') },

  { id: 'glasses', label: 'Óculos / Máscara', group: 'acessorios', isActive: (c) => c.glasses !== 'nenhum' && notHidden(c, 'glasses') },
  { id: 'earrings', label: 'Brincos', group: 'acessorios', isActive: (c) => c.earrings !== 'nenhum' && notHidden(c, 'earrings') },
  { id: 'necklace', label: 'Colar', group: 'acessorios', isActive: (c) => c.necklace !== 'nenhum' && notHidden(c, 'necklace') },
  { id: 'headgear', label: 'Chapéu / Coroa', group: 'acessorios', isActive: (c) => c.headgear !== 'nenhum' && notHidden(c, 'headgear') },
  { id: 'hybrid_horns', label: 'Chifres / Auréola', group: 'acessorios', isActive: (c) => Boolean(c.hybridHorns && c.hybridHorns !== 'nenhum') && notHidden(c, 'hybrid_horns') },
  { id: 'back_accessory', label: 'Asas / Costas', group: 'acessorios', isActive: (c) => (c.backAccessory !== 'nenhum' || Boolean(c.hybridWings && c.hybridWings !== 'nenhum')) && notHidden(c, 'back_accessory') },

  { id: 'backdrop', label: 'Fundo / Cenário', group: 'cena', isActive: (c) => c.backdrop !== 'transparente' },
  { id: 'effect', label: 'Efeitos', group: 'cena', isActive: (c) => c.effect !== 'nenhum' && notHidden(c, 'effect') },
  { id: 'frame', label: 'Moldura', group: 'cena', isActive: (c) => c.frame !== 'nenhum' && notHidden(c, 'frame') },
];

export function getActiveExportParts(config: CharacterAvatarConfig): AvatarExportPartDef[] {
  return AVATAR_EXPORT_PARTS.filter((part) => part.isActive(config));
}

export function sanitizePartSlug(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'parte'
  );
}

export interface BBoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Computes a padded square SVG viewBox string centered on a part's bounding box
 * so cropped single-part WebP/SVG exports stay centered with clean breathing room.
 */
export function computeSquareCropViewBox(
  boxes: BBoxRect[],
  paddingRatio = 0.14,
  minSize = 36
): string | null {
  const valid = boxes.filter(
    (b) => Number.isFinite(b.x) && Number.isFinite(b.y) && b.width > 0.25 && b.height > 0.25
  );
  if (valid.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const b of valid) {
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  const w = maxX - minX;
  const h = maxY - minY;
  const rawSide = Math.max(w, h, minSize);
  const pad = Math.max(6, rawSide * paddingRatio);
  const side = rawSide + pad * 2;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  return `${(cx - side / 2).toFixed(2)} ${(cy - side / 2).toFixed(2)} ${side.toFixed(2)} ${side.toFixed(2)}`;
}

/**
 * Clones an avatar SVG and isolates ONLY elements tagged with `data-export-part="${partId}"`,
 * preserving `<defs>` gradients/clipPaths and all ancestor `<g>` transforms while stripping sculpt guides.
 */
export function buildIsolatedPartSvgElement(
  sourceSvg: SVGSVGElement,
  partId: string,
  options?: { tightCrop?: boolean; size?: number }
): SVGSVGElement | null {
  const liveTargets = Array.from(
    sourceSvg.querySelectorAll(`[data-export-part="${partId}"]`)
  ) as SVGGraphicsElement[];

  if (liveTargets.length === 0) return null;

  let tightViewBox: string | null = null;
  if (options?.tightCrop) {
    const svgCtm = sourceSvg.getScreenCTM();
    const invSvg = svgCtm ? svgCtm.inverse() : null;
    const boxes: BBoxRect[] = [];

    for (const el of liveTargets) {
      try {
        const bbox = el.getBBox();
        if (bbox.width <= 0 && bbox.height <= 0) continue;
        const ctm = el.getScreenCTM();
        if (ctm && invSvg) {
          const mat = invSvg.multiply(ctm);
          const pts = [
            new DOMPoint(bbox.x, bbox.y).matrixTransform(mat),
            new DOMPoint(bbox.x + bbox.width, bbox.y).matrixTransform(mat),
            new DOMPoint(bbox.x, bbox.y + bbox.height).matrixTransform(mat),
            new DOMPoint(bbox.x + bbox.width, bbox.y + bbox.height).matrixTransform(mat),
          ];
          const xs = pts.map((p) => p.x);
          const ys = pts.map((p) => p.y);
          const minX = Math.min(...xs);
          const minY = Math.min(...ys);
          boxes.push({
            x: minX,
            y: minY,
            width: Math.max(...xs) - minX,
            height: Math.max(...ys) - minY,
          });
        } else {
          boxes.push(bbox);
        }
      } catch {
        // Ignore non-rendered SVG nodes
      }
    }
    tightViewBox = computeSquareCropViewBox(boxes);
  }

  const clone = sourceSvg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-sculpt-ui="true"]').forEach((node) => node.remove());

  const cloneTargets = new Set(
    Array.from(clone.querySelectorAll(`[data-export-part="${partId}"]`))
  );
  if (cloneTargets.size === 0) return null;

  const hasTargetDescendant = (node: Element) => {
    for (const target of cloneTargets) {
      if (node.contains(target)) return true;
    }
    return false;
  };

  const hasTargetAncestor = (node: Element) => {
    for (const target of cloneTargets) {
      if (target !== node && target.contains(node)) return true;
    }
    return false;
  };

  clone.querySelectorAll('[data-export-part]').forEach((node) => {
    if (cloneTargets.has(node) || hasTargetAncestor(node)) return;
    if (hasTargetDescendant(node)) {
      // Keep wrapper transform, remove sibling shapes that do not lead to target
      Array.from(node.children).forEach((child) => {
        if (!hasTargetDescendant(child) && !cloneTargets.has(child)) {
          child.remove();
        }
      });
      return;
    }
    node.remove();
  });

  if (partId !== 'backdrop') {
    clone.querySelectorAll('[data-export-backdrop="true"]').forEach((n) => n.remove());
  }

  if (tightViewBox) {
    clone.setAttribute('viewBox', tightViewBox);
  }
  const size = options?.size ?? 1024;
  clone.setAttribute('width', String(size));
  clone.setAttribute('height', String(size));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

  return clone;
}
