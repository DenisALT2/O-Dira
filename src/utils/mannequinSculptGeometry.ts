import * as THREE from 'three';

export interface AnatomicalRing {
  y: number;
  rx: number;
  rzFront: number;
  rzBack: number;
  cx?: number;
  cz?: number;
  /** Subtle anatomical sternum/spine groove along x=0 (0 = smooth, ~0.08 = subtle groove) */
  centerGroove?: number;
  /** Superellipse factor (0 = ellipse, 0.15 = gently squared rib/shoulder fullness) */
  squareness?: number;
}

/**
 * Averages vertex normals across the azimuthal UV seam (s = 0 and s = segs)
 * so computeVertexNormals() produces zero vertical creases down the center line.
 */
function weldAzimuthalSeamNormals(
  geo: THREE.BufferGeometry,
  rows: number,
  segs: number
): void {
  const norm = geo.getAttribute('normal');
  if (!norm) return;
  const cols = segs + 1;
  for (let r = 0; r < rows; r++) {
    const i0 = r * cols;
    const i1 = r * cols + segs;
    const nx = norm.getX(i0) + norm.getX(i1);
    const ny = norm.getY(i0) + norm.getY(i1);
    const nz = norm.getZ(i0) + norm.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    const ux = nx / len;
    const uy = ny / len;
    const uz = nz / len;
    norm.setXYZ(i0, ux, uy, uz);
    norm.setXYZ(i1, ux, uy, uz);
  }
  norm.needsUpdate = true;
}

/**
 * Generates a closed, water-tight organic BufferGeometry by lofting through
 * asymmetric anatomical cross-section rings (elliptical/superelliptical with
 * independent front/back sagittal depth and center S-curve offsets).
 */
export function makeAnatomicalLoft(
  rings: AnatomicalRing[],
  radialSegs = 28
): THREE.BufferGeometry {
  const segs = Math.max(12, radialSegs);
  const cols = segs + 1;
  const rows = rings.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const ring = rings[r];
    const v = rows > 1 ? r / (rows - 1) : 0;
    const cx = ring.cx ?? 0;
    const cz = ring.cz ?? 0;
    const sq = ring.squareness ?? 0;
    const groove = ring.centerGroove ?? 0;

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const rzBase = cosP >= 0 ? ring.rzFront : ring.rzBack;

      const absSin = Math.abs(sinP);
      const absCos = Math.abs(cosP);
      const sqBoost = sq > 0 ? 1 + sq * Math.pow(absSin * absCos, 2) * 4 : 1;

      let grooveFactor = 1;
      if (groove !== 0) {
        const centerProximity = Math.exp(-Math.pow(sinP / 0.28, 2));
        grooveFactor = 1 - groove * centerProximity * (cosP < 0 ? 1.15 : 0.65);
      }

      const x = cx + ring.rx * sinP * sqBoost;
      const z = cz + rzBase * cosP * sqBoost * grooveFactor;
      positions.push(x, ring.y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * cols + s;
      const b = a + 1;
      const c = (r + 1) * cols + s;
      const d = c + 1;

      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  weldAzimuthalSeamNormals(geo, rows, segs);
  return geo;
}

/**
 * Evaluates a point on our parametric stylized human head at polar angle `theta`
 * (0 = crown, pi = underside of chin) and azimuth `phi` (0 = +Z face center).
 * Proportioned cleanly as a balanced human head with realistic jaw width and rounded chin.
 */
export function sampleHumanHeadPoint(
  theta: number,
  phi: number
): [number, number, number] {
  const sinT = Math.sin(theta);
  const ny = Math.cos(theta); // +1 = crown, -1 = chin underside
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);

  const y =
    ny >= 0
      ? 0.114 * Math.pow(ny, 0.94)
      : -0.11 * Math.pow(-ny, 0.95);

  // Balanced stylized human cranium & jaw width (natural jawline angle instead of pointy cone)
  let rxScale = 0.0745;
  if (ny < 0.12) {
    const jawT = Math.max(0, Math.min(1, (0.12 - ny) / 1.12));
    // Stay fuller through cheeks & gonial jaw (jawT < 0.6), curve softly at chin
    rxScale = 0.0745 * (1 - 0.36 * Math.pow(jawT, 1.85));
    // Subtle cheekbone fullness around ny ~ -0.05
    const cheekBump = Math.exp(-Math.pow((ny + 0.05) / 0.2, 2));
    rxScale += 0.003 * cheekBump;
  } else {
    const crownT = (ny - 0.12) / 0.88;
    rxScale = 0.0745 * (1 - 0.07 * crownT * crownT);
  }
  const templeFlat =
    Math.exp(-Math.pow((ny - 0.24) / 0.22, 2)) * Math.pow(Math.abs(sinP), 2.4);
  rxScale -= 0.0025 * templeFlat;

  let rz = cosP >= 0 ? 0.082 : 0.095;
  let zShift = 0;

  if (ny < 0) {
    const lowerT = Math.min(1, -ny);
    if (cosP >= 0) {
      rz = 0.082 * (1 - 0.22 * Math.pow(lowerT, 1.5));
    } else {
      rz = 0.095 * (1 - 0.44 * Math.pow(lowerT, 1.15));
    }
  }

  if (cosP > 0) {
    const frontWeight = Math.pow(cosP, 1.5);

    const browRidge =
      Math.exp(-Math.pow((ny - 0.17) / 0.09, 2)) *
      Math.exp(-Math.pow(sinP / 0.55, 2));
    zShift += 0.0035 * browRidge * frontWeight;

    const eyeSocketVert = Math.exp(-Math.pow((ny - 0.02) / 0.09, 2));
    const eyeSocketHoriz = Math.exp(-Math.pow((Math.abs(sinP) - 0.34) / 0.2, 2));
    zShift -= 0.0038 * eyeSocketVert * eyeSocketHoriz * frontWeight;

    const noseHoriz = Math.exp(-Math.pow(sinP / 0.15, 2));
    const noseBridge = Math.exp(-Math.pow((ny + 0.08) / 0.16, 2));
    const noseTip = Math.exp(-Math.pow((ny + 0.2) / 0.085, 2));
    zShift += (0.0078 * noseBridge + 0.0076 * noseTip) * noseHoriz * frontWeight;

    const mouthMound =
      Math.exp(-Math.pow((ny + 0.44) / 0.1, 2)) *
      Math.exp(-Math.pow(sinP / 0.36, 2));
    const chinMound =
      Math.exp(-Math.pow((ny + 0.72) / 0.13, 2)) *
      Math.exp(-Math.pow(sinP / 0.42, 2));
    const labioDip =
      Math.exp(-Math.pow((ny + 0.57) / 0.07, 2)) *
      Math.exp(-Math.pow(sinP / 0.34, 2));
    zShift += (0.004 * mouthMound - 0.002 * labioDip + 0.0055 * chinMound) * frontWeight;
  } else {
    const occiput = Math.exp(-Math.pow((ny - 0.12) / 0.34, 2)) * Math.pow(-cosP, 1.4);
    zShift -= 0.0045 * occiput;
  }

  // Slightly widen chin bottom so sinT near theta=PI remains gently rounded
  const chinRound = ny < -0.5 ? 1 + 0.12 * Math.pow((-ny - 0.5) / 0.5, 1.2) : 1;
  const x = rxScale * sinT * sinP * chinRound;
  const z = rz * sinT * cosP + zShift;
  return [x, y, z];
}

/**
 * Builds a single continuous, seamless stylized human head BufferGeometry with
 * welded center normals so there is zero vertical seam line down the face.
 */
export function makeSculptedHumanHeadGeo(
  radialSegs = 34,
  heightSegs = 28
): THREE.BufferGeometry {
  const segs = Math.max(16, radialSegs);
  const rows = Math.max(14, heightSegs);
  const cols = segs + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const theta = 0.002 + v * (Math.PI - 0.004);
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const phi = u * Math.PI * 2;
      const [x, y, z] = sampleHumanHeadPoint(theta, phi);
      positions.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * cols + s;
      const b = a + 1;
      const c = (r + 1) * cols + s;
      const d = c + 1;

      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  weldAzimuthalSeamNormals(geo, rows + 1, segs);
  return geo;
}

/**
 * Builds a single fluid sculpted anatomical foot oriented along +Z (toe forward),
 * whose sole bottom rests mathematically flush at y = -0.078m in ankle-local coordinates.
 */
export function makeSculptedFootGeo(legsW: number, radialSegs = 22): THREE.BufferGeometry {
  const segs = Math.max(14, radialSegs);
  const rings: AnatomicalRing[] = [
    { y: -0.078, rx: 0.004 * legsW, rzFront: 0.015, rzBack: 0.005, cz: 0.048 },
    { y: -0.0765, rx: 0.036 * legsW, rzFront: 0.095, rzBack: 0.068, cz: 0.044, squareness: 0.14 },
    { y: -0.068, rx: 0.038 * legsW, rzFront: 0.104, rzBack: 0.071, cz: 0.043, squareness: 0.12 },
    { y: -0.056, rx: 0.034 * legsW, rzFront: 0.088, rzBack: 0.062, cz: 0.034, squareness: 0.08 },
    { y: -0.041, rx: 0.03 * legsW, rzFront: 0.062, rzBack: 0.052, cz: 0.022 },
    { y: -0.024, rx: 0.028 * legsW, rzFront: 0.038, rzBack: 0.042, cz: 0.009 },
    { y: -0.008, rx: 0.027 * legsW, rzFront: 0.029, rzBack: 0.031, cz: 0.002 },
    { y: 0.008, rx: 0.0275 * legsW, rzFront: 0.027, rzBack: 0.028, cz: 0.0 },
  ];
  return makeAnatomicalLoft(rings, segs);
}
