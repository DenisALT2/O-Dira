import type { CharacterAvatarConfig } from '../../../../../../core/types/vault';
import type { deriveMaterialRamp, deriveSkinRamp } from '../../../../../../shared/utils/avatarColors';
import type { AvatarAnatomy } from '../../../../../../shared/utils/avatarAnatomy';

const f2 = (n: number) => Number(n.toFixed(2));

export interface LocalFootwearCtx {
  c: CharacterAvatarConfig;
  a: AvatarAnatomy;
  side: 'left' | 'right';
  s: -1 | 1;
  skin: ReturnType<typeof deriveSkinRamp>;
  shoeMat: ReturnType<typeof deriveMaterialRamp>;
  shoeAcc: ReturnType<typeof deriveMaterialRamp>;
  legDetMat: ReturnType<typeof deriveMaterialRamp>;
  sw: number;
  shadowScale: number;
}

interface LocalFootGeo {
  upper: string;
  sole: string;
  toeCap: string;
  xl: number;
  xr: number;
  soleTopY: number;
  soleBotY: number;
  cxFoot: number;
}

/** Local foot geometry centered at ankle pivot `(0, 0)` so rotating `rig-foot` pivots cleanly at the ankle. */
function buildLocalFootGeo(
  a: AvatarAnatomy,
  s: -1 | 1,
  opts?: { inflate?: number; soleThick?: number; pointed?: boolean }
): LocalFootGeo {
  const k = opts?.inflate ?? 1.4;
  const soleThick = opts?.soleThick ?? 6;
  const pointed = opts?.pointed ?? false;
  const aH = a.ankleHalf + k;
  const o = s * 3.2;
  const halfToe = (pointed ? 9.4 : 10.6) + k * 0.85;
  const soleTopY = 21.5;
  const soleBotY = soleTopY + soleThick;
  const xl = -halfToe + o;
  const xr = halfToe + o;
  const cxFoot = (xl + xr) / 2;

  const upper = [
    `M${f2(-aH)},-4`,
    `C${f2(-aH - 0.8)},7 ${f2(xl + 0.8)},14 ${f2(xl)},${f2(soleTopY)}`,
    `Q${f2(cxFoot)},${f2(soleTopY + 3.2)} ${f2(xr)},${f2(soleTopY)}`,
    `C${f2(xr - 0.8)},14 ${f2(aH + 0.8)},7 ${f2(aH)},-4`,
    `C${f2(aH)},-9.5 ${f2(-aH)},-9.5 ${f2(-aH)},-4 Z`,
  ].join(' ');

  const sole = [
    `M${f2(xl - 0.5)},${f2(soleTopY - 0.5)}`,
    `Q${f2(cxFoot)},${f2(soleTopY + 3.4)} ${f2(xr + 0.5)},${f2(soleTopY - 0.5)}`,
    `L${f2(xr + 0.4)},${f2(soleBotY - 1.5)}`,
    `Q${f2(cxFoot)},${f2(soleBotY + 2.8)} ${f2(xl - 0.4)},${f2(soleBotY - 1.5)} Z`,
  ].join(' ');

  const toeCap = `M${f2(xl + 1.2)},${f2(soleTopY)} C${f2(xl + 2.5)},13.5 ${f2(xr - 2.5)},13.5 ${f2(xr - 1.2)},${f2(soleTopY)} Q${f2(cxFoot)},${f2(soleTopY + 2.8)} ${f2(xl + 1.2)},${f2(soleTopY)} Z`;

  return { upper, sole, toeCap, xl, xr, soleTopY, soleBotY, cxFoot };
}

/** Local shaft geometry inside `rig-shin` where knee is `(0, 0)` and ankle is `(0, a.shinLen)`. */
function buildLocalShaftGeo(a: AvatarAnatomy, height: number, pad = 2.0) {
  const L = a.shinLen;
  const t = Math.min(1.16, height / Math.max(1, L));
  const clampedT = Math.min(1, t);
  const interpHalf =
    t > 1
      ? a.kneeHalf + (a.thighHalf - a.kneeHalf) * Math.min(1, (t - 1) * 1.4)
      : a.ankleHalf + (a.calfHalf - a.ankleHalf) * Math.min(1, clampedT * 1.45);
  const topHalf = Math.min(a.thighHalf + 1.5, interpHalf) + pad;
  const botHalf = a.ankleHalf + pad;
  const topY = L - height;
  const path = [
    `M${f2(-botHalf)},${f2(L + 3)}`,
    `C${f2(-botHalf - 0.6)},${f2(L - height * 0.45)} ${f2(-topHalf - 0.5)},${f2(topY + height * 0.28)} ${f2(-topHalf)},${f2(topY)}`,
    `Q0,${f2(topY - 3.5)} ${f2(topHalf)},${f2(topY)}`,
    `C${f2(topHalf + 0.5)},${f2(topY + height * 0.28)} ${f2(botHalf + 0.6)},${f2(L - height * 0.45)} ${f2(botHalf)},${f2(L + 3)} Z`,
  ].join(' ');
  return { path, topY, topHalf, botHalf, ankleY: L };
}

function renderLugTread(geo: LocalFootGeo, ink: string, sw: number) {
  const y0 = geo.soleBotY - 2.6;
  const y1 = geo.soleBotY + 0.8;
  const span = geo.xr - geo.xl;
  const lines: string[] = [];
  for (let i = 1; i <= 5; i++) {
    const px = geo.xl + (span * i) / 6;
    lines.push(`M${f2(px)},${f2(y0)} L${f2(px)},${f2(y1)}`);
  }
  return <path d={lines.join(' ')} fill="none" stroke={ink} strokeWidth={Math.max(1.0, sw * 0.58)} opacity="0.82" />;
}

function renderShaftLaces(
  startY: number,
  endY: number,
  s: -1 | 1,
  rows: number,
  laceCol: string,
  ink: string,
  sw: number
) {
  const paths: string[] = [];
  const step = (endY - startY) / Math.max(1, rows);
  for (let i = 0; i < rows; i++) {
    const y = startY + i * step;
    const cx = s * (0.6 + i * 0.22);
    const hw = 3.8 + i * 0.16;
    paths.push(`M${f2(cx - hw)},${f2(y)} L${f2(cx + hw)},${f2(y + 3.0)}`);
    paths.push(`M${f2(cx + hw)},${f2(y)} L${f2(cx - hw)},${f2(y + 3.0)}`);
  }
  return (
    <g>
      <path d={paths.join(' ')} fill="none" stroke={ink} strokeWidth={Math.max(1.3, sw * 0.72)} opacity="0.72" />
      <path d={paths.join(' ')} fill="none" stroke={laceCol} strokeWidth={Math.max(0.85, sw * 0.42)} />
    </g>
  );
}

function renderCuffShadow(topY: number, topHalf: number, shadowCol: string, shadowScale: number) {
  if (shadowScale < 0.08) return null;
  return (
    <path
      d={`M${f2(-topHalf + 1)},${f2(topY - 1)} Q0,${f2(topY - 5)} ${f2(topHalf - 1)},${f2(topY - 1)} L${f2(topHalf - 1)},${f2(topY + 4)} Q0,${f2(topY)} ${f2(-topHalf + 1)},${f2(topY + 4)} Z`}
      fill={shadowCol}
      opacity={Math.min(0.35, 0.24 * shadowScale)}
      stroke="none"
    />
  );
}

/**
 * PART A — Renders the boot/shoe SHAFT inside `rig-shin` (local coords: knee=(0,0), ankle=(0, a.shinLen)).
 * Stays glued to the calf/shin when the knee or ankle rotates!
 */
export function renderFootwearShaftLocal(ctx: LocalFootwearCtx) {
  const { c, a, s, skin, shoeMat, shoeAcc, legDetMat, sw, shadowScale } = ctx;
  const id = c.footwear || c.footStyle || 'tenis';
  const ink = shoeMat.ink;
  const detSw = Math.max(0.95, sw * 0.58);

  if (id === 'descalco' || id === 'sapato_social' || id === 'sapatilha' || id === 'pata_animal') {
    return null;
  }

  if (id === 'meia') {
    const shaft = buildLocalShaftGeo(a, 24, 0.9);
    return (
      <g>
        <path d={shaft.path} fill={legDetMat.base} stroke={legDetMat.ink} strokeWidth={sw} />
        <path d={`M${f2(-shaft.topHalf)},${f2(shaft.topY + 4)} Q0,${f2(shaft.topY + 1)} ${f2(shaft.topHalf)},${f2(shaft.topY + 4)}`} fill="none" stroke={legDetMat.ink} strokeWidth={detSw} opacity="0.65" />
      </g>
    );
  }

  if (id === 'sandalia') {
    const L = a.shinLen;
    return (
      <path
        d={`M${f2(-a.ankleHalf - 0.5)},${f2(L - 2)} L${f2(a.ankleHalf + 0.5)},${f2(L - 12)} M${f2(a.ankleHalf + 0.5)},${f2(L - 2)} L${f2(-a.ankleHalf - 0.5)},${f2(L - 12)} M${f2(-a.ankleHalf - 0.5)},${f2(L - 14)} Q0,${f2(L - 17)} ${f2(a.ankleHalf + 0.5)},${f2(L - 14)}`}
        fill="none"
        stroke={shoeAcc.base}
        strokeWidth={Math.max(1.8, sw * 0.95)}
      />
    );
  }

  if (id === 'coturno') {
    const shaftH = Math.min(a.shinLen * 0.44, 58);
    const shaft = buildLocalShaftGeo(a, shaftH, 2.4);
    return (
      <g>
        {renderCuffShadow(shaft.topY, shaft.topHalf, skin.midShade, shadowScale)}
        <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path
          d={`M${f2(-s * shaft.topHalf * 0.85)},${f2(shaft.topY + 2)} L${f2(-s * shaft.botHalf * 0.85)},${f2(shaft.ankleY + 2)} L${f2(-s * shaft.botHalf * 0.3)},${f2(shaft.ankleY + 2)} L${f2(-s * shaft.topHalf * 0.3)},${f2(shaft.topY + 2)} Z`}
          fill={shoeMat.shade}
          opacity="0.42"
          stroke="none"
        />
        {renderShaftLaces(shaft.topY + 8, shaft.ankleY - 4, s, 4, shoeAcc.highlight, ink, sw)}
        <path d={`M${f2(-shaft.topHalf)},${f2(shaft.topY + 5)} Q0,${f2(shaft.topY + 2)} ${f2(shaft.topHalf)},${f2(shaft.topY + 5)}`} fill="none" stroke={ink} strokeWidth={detSw} opacity="0.65" />
      </g>
    );
  }

  if (id === 'bota_plataforma') {
    const shaftH = Math.min(a.shinLen * 0.56, 74);
    const shaft = buildLocalShaftGeo(a, shaftH, 2.8);
    const strapOffsets = [shaftH * 0.22, shaftH * 0.52, shaftH * 0.82];
    return (
      <g>
        {renderCuffShadow(shaft.topY, shaft.topHalf, skin.midShade, shadowScale)}
        <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        {strapOffsets.map((off, idx) => {
          const t = off / Math.max(1, shaftH);
          const sy = shaft.ankleY - off;
          const shw = shaft.botHalf + (shaft.topHalf - shaft.botHalf) * t + 0.8;
          const bx = s * (shw * 0.35);
          return (
            <g key={idx}>
              <path
                d={`M${f2(-shw)},${f2(sy - 2.5)} Q0,${f2(sy + 0.5)} ${f2(shw)},${f2(sy - 2.5)} L${f2(shw)},${f2(sy + 2.8)} Q0,${f2(sy + 5.8)} ${f2(-shw)},${f2(sy + 2.8)} Z`}
                fill={shoeMat.shade}
                stroke={ink}
                strokeWidth={detSw}
              />
              <rect x={f2(bx - 3)} y={f2(sy - 2.2)} width="6" height="6" rx="1.2" fill={shoeAcc.highlight} stroke={ink} strokeWidth={detSw * 0.85} />
            </g>
          );
        })}
      </g>
    );
  }

  if (id === 'bota_alta') {
    const shaftH = a.shinLen * 1.04;
    const shaft = buildLocalShaftGeo(a, shaftH, 2.2);
    return (
      <g>
        {renderCuffShadow(shaft.topY, shaft.topHalf, skin.midShade, shadowScale)}
        <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={`M0,${f2(shaft.topY + 4)} Q${f2(s * 1.5)},${f2(shaft.ankleY - shaftH * 0.45)} 0,${f2(shaft.ankleY)}`} fill="none" stroke={ink} strokeWidth={detSw * 0.8} opacity="0.45" />
        <path
          d={`M${f2(-shaft.topHalf - 0.8)},${f2(shaft.topY + 1)} Q0,${f2(shaft.topY - 7)} ${f2(shaft.topHalf + 0.8)},${f2(shaft.topY + 1)} L${f2(shaft.topHalf + 0.4)},${f2(shaft.topY + 9)} Q0,${f2(shaft.topY + 3)} ${f2(-shaft.topHalf - 0.4)},${f2(shaft.topY + 9)} Z`}
          fill={shoeAcc.base}
          stroke={ink}
          strokeWidth={sw * 0.88}
        />
      </g>
    );
  }

  if (id === 'bota_aventura') {
    const shaftH = Math.min(a.shinLen * 0.62, 82);
    const shaft = buildLocalShaftGeo(a, shaftH, 2.4);
    return (
      <g>
        {renderCuffShadow(shaft.topY, shaft.topHalf, skin.midShade, shadowScale)}
        <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path
          d={`M${f2(-shaft.topHalf - 2.4)},${f2(shaft.topY - 1)} Q0,${f2(shaft.topY + 4)} ${f2(shaft.topHalf + 2.4)},${f2(shaft.topY - 1)} L${f2(shaft.topHalf + 2.8)},${f2(shaft.topY + 18)} Q0,${f2(shaft.topY + 23)} ${f2(-shaft.topHalf - 2.8)},${f2(shaft.topY + 18)} Z`}
          fill={shoeAcc.base}
          stroke={ink}
          strokeWidth={sw * 0.92}
        />
        <path
          d={`M${f2(-shaft.botHalf - 1)},${f2(shaft.ankleY - 8)} Q0,${f2(shaft.ankleY - 4)} ${f2(shaft.botHalf + 1)},${f2(shaft.ankleY - 8)} L${f2(shaft.botHalf + 1)},${f2(shaft.ankleY - 2)} Q0,${f2(shaft.ankleY + 2)} ${f2(-shaft.botHalf - 1)},${f2(shaft.ankleY - 2)} Z`}
          fill={shoeAcc.shade}
          stroke={ink}
          strokeWidth={detSw}
        />
        <rect x={f2(s * 4.5 - 3)} y={f2(shaft.ankleY - 7.5)} width="6" height="6.2" rx="1.2" fill="#EAB308" stroke={ink} strokeWidth={detSw * 0.85} />
      </g>
    );
  }

  if (id === 'bota_curta') {
    const shaft = buildLocalShaftGeo(a, 30, 1.8);
    return (
      <g>
        {renderCuffShadow(shaft.topY, shaft.topHalf, skin.midShade, shadowScale)}
        <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path
          d={`M${f2(s * (shaft.botHalf - 4.2))},${f2(shaft.topY + 2)} L${f2(s * (shaft.botHalf - 0.5))},${f2(shaft.topY + 2)} L${f2(s * (shaft.botHalf - 0.5))},${f2(shaft.ankleY + 1)} L${f2(s * (shaft.botHalf - 4.2))},${f2(shaft.ankleY + 1)} Z`}
          fill={shoeAcc.deep}
          stroke={ink}
          strokeWidth={detSw * 0.8}
        />
      </g>
    );
  }

  if (id === 'bota_vitoriana') {
    const shaftH = Math.min(a.shinLen * 0.54, 70);
    const shaft = buildLocalShaftGeo(a, shaftH, 1.8);
    return (
      <g>
        {renderCuffShadow(shaft.topY, shaft.topHalf, skin.midShade, shadowScale)}
        <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <line x1={f2(s * 1)} y1={f2(shaft.topY + 4)} x2={f2(s * 2)} y2={f2(shaft.ankleY)} stroke={ink} strokeWidth={detSw} />
        {[0, 1, 2, 3, 4].map((i) => {
          const t = i / 4;
          return (
            <circle
              key={i}
              cx={f2(s * (1 + t * 1.2))}
              cy={f2(shaft.topY + 8 + t * (shaftH - 12))}
              r="1.5"
              fill={shoeAcc.highlight}
              stroke={ink}
              strokeWidth={detSw * 0.65}
            />
          );
        })}
      </g>
    );
  }

  if (id === 'bota_pele') {
    const shaftH = Math.min(a.shinLen * 0.5, 64);
    const shaft = buildLocalShaftGeo(a, shaftH, 2.4);
    const fy = shaft.topY;
    const fw = shaft.topHalf + 3.4;
    return (
      <g>
        {renderCuffShadow(shaft.topY, shaft.topHalf, skin.midShade, shadowScale)}
        <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        {renderShaftLaces(shaft.topY + 18, shaft.ankleY - 4, s, 3, shoeAcc.base, ink, sw)}
        <path
          d={`M${f2(-fw)},${f2(fy + 6)} C${f2(-fw - 2)},${f2(fy - 4)} ${f2(-fw * 0.45)},${f2(fy - 7)} ${f2(-fw * 0.25)},${f2(fy - 3)} C-2,${f2(fy - 8)} 2,${f2(fy - 8)} ${f2(fw * 0.25)},${f2(fy - 3)} C${f2(fw * 0.45)},${f2(fy - 7)} ${f2(fw + 2)},${f2(fy - 4)} ${f2(fw)},${f2(fy + 6)} C${f2(fw + 1)},${f2(fy + 15)} ${f2(fw * 0.5)},${f2(fy + 18)} ${f2(fw * 0.2)},${f2(fy + 15)} C0,${f2(fy + 19)} ${f2(-fw * 0.2)},${f2(fy + 15)} ${f2(-fw * 0.5)},${f2(fy + 18)} C${f2(-fw - 1)},${f2(fy + 15)} ${f2(-fw)},${f2(fy + 6)} Z`}
          fill={shoeAcc.highlight}
          stroke={ink}
          strokeWidth={sw * 0.9}
        />
      </g>
    );
  }

  if (id === 'bota_blindada') {
    const shaftH = a.shinLen * 0.94;
    const shaft = buildLocalShaftGeo(a, shaftH, 2.8);
    return (
      <g>
        {renderCuffShadow(shaft.topY, shaft.topHalf, skin.midShade, shadowScale)}
        <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        {[0.28, 0.56, 0.82].map((t, i) => {
          const py = shaft.ankleY - shaftH * t;
          const pw = shaft.botHalf + (shaft.topHalf - shaft.botHalf) * t;
          return <path key={i} d={`M${f2(-pw)},${f2(py)} L0,${f2(py + 4.5)} L${f2(pw)},${f2(py)}`} fill="none" stroke={ink} strokeWidth={detSw} />;
        })}
        <path
          d={`M${f2(-shaft.topHalf - 1.5)},${f2(shaft.topY + 6)} L0,${f2(shaft.topY - 12)} L${f2(shaft.topHalf + 1.5)},${f2(shaft.topY + 6)} L0,${f2(shaft.topY + 14)} Z`}
          fill={shoeAcc.base}
          stroke={ink}
          strokeWidth={sw * 0.92}
        />
      </g>
    );
  }

  if (id === 'tenis_chunky') {
    const shaft = buildLocalShaftGeo(a, 12, 2.2);
    return <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />;
  }

  // --- EXPANSÃO CULTURAL & ESTILOSA (SHAFTS) ---
  if (id === 'geta_tabi') {
    const shaft = buildLocalShaftGeo(a, 24, 0.8);
    return <path d={shaft.path} fill="#f8fafc" stroke={ink} strokeWidth={sw * 0.88} />;
  }
  if (id === 'babouche_jutti' || id === 'alpargata_huarache') {
    return null;
  }
  if (id === 'mocassim_franjas') {
    const shaft = buildLocalShaftGeo(a, 34, 2.2);
    return (
      <g>
        <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path
          d={`M${f2(-shaft.topHalf - 2)},${f2(shaft.topY + 12)} L${f2(-shaft.topHalf + 2)},${f2(shaft.topY + 24)} L${f2(-shaft.topHalf + 6)},${f2(shaft.topY + 14)} L0,${f2(shaft.topY + 26)} L${f2(shaft.topHalf - 6)},${f2(shaft.topY + 14)} L${f2(shaft.topHalf - 2)},${f2(shaft.topY + 24)} L${f2(shaft.topHalf + 2)},${f2(shaft.topY + 12)}`}
          fill="none"
          stroke={shoeAcc.highlight}
          strokeWidth={detSw * 1.15}
        />
      </g>
    );
  }
  if (id === 'sandalia_gladiadora') {
    const shaft = buildLocalShaftGeo(a, 54, 1.0);
    return (
      <g fill="none" stroke={shoeMat.base} strokeWidth={sw * 1.25}>
        {[0.18, 0.42, 0.66, 0.88].map((t, i) => {
          const y = shaft.ankleY - 54 * t;
          const hw = shaft.botHalf + (shaft.topHalf - shaft.botHalf) * t;
          return <path key={i} d={`M${f2(-hw - 1)},${f2(y)} Q0,${f2(y + 4)} ${f2(hw + 1)},${f2(y)}`} />;
        })}
        <path d={`M${f2(-shaft.botHalf)},${f2(shaft.ankleY)} L${f2(shaft.topHalf)},${f2(shaft.topY + 6)} M${f2(shaft.botHalf)},${f2(shaft.ankleY)} L${f2(-shaft.topHalf)},${f2(shaft.topY + 6)}`} stroke={ink} strokeWidth={detSw * 0.85} />
      </g>
    );
  }
  if (id === 'bota_western') {
    const shaft = buildLocalShaftGeo(a, 52, 2.8);
    return (
      <g>
        <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={`M${f2(-shaft.topHalf)},${f2(shaft.topY + 4)} Q0,${f2(shaft.topY + 14)} ${f2(shaft.topHalf)},${f2(shaft.topY + 4)}`} fill="none" stroke={shoeAcc.highlight} strokeWidth={detSw * 1.15} />
        <path d={`M0,${f2(shaft.topY + 14)} L${f2(-shaft.botHalf * 0.5)},${f2(shaft.ankleY - 12)} L0,${f2(shaft.ankleY - 6)} L${f2(shaft.botHalf * 0.5)},${f2(shaft.ankleY - 12)} Z`} fill="none" stroke={shoeAcc.highlight} strokeWidth={detSw} />
      </g>
    );
  }
  if (id === 'bota_gotica_correntes') {
    const shaft = buildLocalShaftGeo(a, 58, 3.0);
    return (
      <g>
        <path d={shaft.path} fill={shoeMat.deep} stroke={ink} strokeWidth={sw} />
        {renderShaftLaces(shaft.topY + 8, shaft.ankleY - 4, s, 4, shoeAcc.highlight, ink, sw)}
        {[0.3, 0.65].map((t, i) => {
          const y = shaft.ankleY - 58 * t;
          const hw = shaft.botHalf + (shaft.topHalf - shaft.botHalf) * t;
          return (
            <g key={i}>
              <path d={`M${f2(-hw - 1)},${f2(y)} Q0,${f2(y + 5)} ${f2(hw + 1)},${f2(y)}`} fill="none" stroke="#cbd5e1" strokeWidth={detSw * 1.3} strokeDasharray="2.8 2" />
              <rect x={f2(s * (hw - 4))} y={f2(y - 3)} width="6" height="6" rx="1" fill="#e2e8f0" stroke={ink} strokeWidth={detSw * 0.7} />
            </g>
          );
        })}
      </g>
    );
  }
  if (id === 'sapatilha_fitas') {
    const shaft = buildLocalShaftGeo(a, 38, 0.8);
    return (
      <g fill="none" stroke={shoeAcc.base} strokeWidth={sw * 1.1}>
        <path d={`M${f2(-shaft.botHalf)},${f2(shaft.ankleY)} L${f2(shaft.topHalf)},${f2(shaft.ankleY - 18)} L${f2(-shaft.topHalf)},${f2(shaft.ankleY - 34)}`} />
        <path d={`M${f2(shaft.botHalf)},${f2(shaft.ankleY)} L${f2(-shaft.topHalf)},${f2(shaft.ankleY - 18)} L${f2(shaft.topHalf)},${f2(shaft.ankleY - 34)}`} />
      </g>
    );
  }

  // Default: tenis high-top shaft
  const shaft = buildLocalShaftGeo(a, 20, 2.2);
  return (
    <g>
      <path d={shaft.path} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
      {renderShaftLaces(shaft.topY + 6, shaft.ankleY - 2, s, 2, shoeAcc.highlight, ink, sw)}
    </g>
  );
}

/**
 * PART B — Renders the boot/shoe FOOT + SOLE + TOE inside `rig-foot` (local coords: ankle=(0,0)).
 * Rotates cleanly around the ankle joint with rounded overlap!
 */
export function renderFootwearFootLocal(ctx: LocalFootwearCtx) {
  const { c, a, s, skin, shoeMat, shoeAcc, legDetMat, sw } = ctx;
  const id = c.footwear || c.footStyle || 'tenis';
  const ink = shoeMat.ink;
  const detSw = Math.max(0.95, sw * 0.58);

  if (id === 'descalco') {
    const bare = buildLocalFootGeo(a, s, { inflate: 0, soleThick: 0 });
    return (
      <g>
        <path d={bare.upper} fill={skin.base} stroke={skin.ink} strokeWidth={sw} />
        <path d={`M${f2(bare.cxFoot - 4)},${f2(bare.soleTopY - 0.5)} Q${f2(bare.cxFoot)},${f2(bare.soleTopY + 1.2)} ${f2(bare.cxFoot + 4)},${f2(bare.soleTopY - 0.5)}`} fill="none" stroke={skin.ink} strokeWidth={detSw * 0.8} opacity="0.45" />
      </g>
    );
  }

  if (id === 'meia') {
    const sock = buildLocalFootGeo(a, s, { inflate: 0.6, soleThick: 0 });
    return <path d={sock.upper} fill={legDetMat.base} stroke={legDetMat.ink} strokeWidth={sw} />;
  }

  if (id === 'pata_animal') {
    const paw = buildLocalFootGeo(a, s, { inflate: 2.2, soleThick: 3 });
    return (
      <g>
        <path d={paw.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <g fill="none" stroke={ink} strokeWidth={detSw}>
          <path d={`M${f2(paw.cxFoot - 3.5)},${f2(paw.soleTopY - 5)} L${f2(paw.cxFoot - 4.5)},${f2(paw.soleTopY + 1)}`} />
          <path d={`M${f2(paw.cxFoot + 3.5)},${f2(paw.soleTopY - 5)} L${f2(paw.cxFoot + 4.5)},${f2(paw.soleTopY + 1)}`} />
        </g>
      </g>
    );
  }

  if (id === 'coturno') {
    const geo = buildLocalFootGeo(a, s, { inflate: 2.2, soleThick: 8.5 });
    return (
      <g>
        <path d={geo.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={geo.sole} fill={shoeAcc.deep} stroke={ink} strokeWidth={sw * 0.92} />
        {renderLugTread(geo, ink, sw)}
        <path d={geo.toeCap} fill={shoeMat.highlight} opacity="0.22" stroke={ink} strokeWidth={detSw * 0.8} />
        {renderShaftLaces(1, 10, s, 2, shoeAcc.highlight, ink, sw)}
      </g>
    );
  }

  if (id === 'bota_plataforma') {
    const geo = buildLocalFootGeo(a, s, { inflate: 2.6, soleThick: 14 });
    return (
      <g>
        <path d={geo.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={geo.sole} fill={shoeAcc.deep} stroke={ink} strokeWidth={sw} />
        <path d={`M${f2(geo.xl + 1)},${f2(geo.soleTopY + 5.5)} Q${f2(geo.cxFoot)},${f2(geo.soleTopY + 7.5)} ${f2(geo.xr - 1)},${f2(geo.soleTopY + 5.5)}`} fill="none" stroke={shoeAcc.highlight} strokeWidth={detSw} opacity="0.45" />
        {renderLugTread(geo, ink, sw)}
      </g>
    );
  }

  if (id === 'bota_alta' || id === 'bota_aventura' || id === 'bota_curta' || id === 'bota_pele') {
    const geo = buildLocalFootGeo(a, s, {
      inflate: id === 'bota_pele' ? 2.2 : id === 'bota_aventura' ? 2.0 : 1.7,
      soleThick: id === 'bota_curta' ? 6.5 : 7.5,
      pointed: id === 'bota_alta' || id === 'bota_curta',
    });
    return (
      <g>
        <path d={geo.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={geo.sole} fill={shoeMat.deep} stroke={ink} strokeWidth={sw * 0.88} />
      </g>
    );
  }

  if (id === 'bota_vitoriana') {
    const geo = buildLocalFootGeo(a, s, { inflate: 1.5, soleThick: 8, pointed: true });
    return (
      <g>
        <path d={geo.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={geo.toeCap} fill={shoeAcc.base} stroke={ink} strokeWidth={detSw} />
        <path d={geo.sole} fill={shoeMat.deep} stroke={ink} strokeWidth={sw * 0.88} />
      </g>
    );
  }

  if (id === 'bota_blindada') {
    const geo = buildLocalFootGeo(a, s, { inflate: 2.4, soleThick: 9 });
    return (
      <g>
        <path d={geo.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={geo.toeCap} fill={shoeAcc.highlight} stroke={ink} strokeWidth={detSw} />
        <path d={geo.sole} fill={shoeMat.deep} stroke={ink} strokeWidth={sw * 0.9} />
        {renderLugTread(geo, ink, sw)}
      </g>
    );
  }

  if (id === 'tenis_chunky') {
    const geo = buildLocalFootGeo(a, s, { inflate: 2.6, soleThick: 11 });
    return (
      <g>
        <path d={geo.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={`M${f2(geo.xl + 2)},${f2(geo.soleTopY - 2)} Q${f2(geo.cxFoot)},8 ${f2(geo.xr - 2)},${f2(geo.soleTopY - 2)} L${f2(geo.xr - 1)},${f2(geo.soleTopY + 1)} Q${f2(geo.cxFoot)},${f2(geo.soleTopY + 3)} ${f2(geo.xl + 1)},${f2(geo.soleTopY + 1)} Z`} fill={shoeAcc.base} stroke={ink} strokeWidth={detSw * 0.85} />
        <path d={geo.sole} fill="#F8FAFC" stroke={ink} strokeWidth={sw * 0.92} />
        <path d={`M${f2(geo.xl + 2)},${f2(geo.soleTopY + 5)} Q${f2(geo.cxFoot - 4)},${f2(geo.soleTopY + 2.5)} ${f2(geo.cxFoot + 2)},${f2(geo.soleTopY + 6)} Q${f2(geo.xr - 3)},${f2(geo.soleTopY + 8)} ${f2(geo.xr - 1)},${f2(geo.soleTopY + 4.5)}`} fill="none" stroke={shoeAcc.base} strokeWidth={detSw * 1.1} />
        {renderShaftLaces(1, 9, s, 2, '#FFFFFF', ink, sw)}
      </g>
    );
  }

  if (id === 'sapato_social') {
    const geo = buildLocalFootGeo(a, s, { inflate: 1.4, soleThick: 6.5 });
    return (
      <g>
        <path d={buildLocalFootGeo(a, s, { inflate: 0.2, soleThick: 0 }).upper} fill={skin.base} stroke="none" />
        <path d={`M${f2(geo.xl)},${f2(geo.soleTopY)} C${f2(geo.xl + 1)},12 ${f2(geo.xr - 1)},12 ${f2(geo.xr)},${f2(geo.soleTopY)} Q${f2(geo.cxFoot)},${f2(geo.soleTopY + 3.2)} ${f2(geo.xl)},${f2(geo.soleTopY)} Z`} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={`M${f2(-a.ankleHalf - 1)},4 Q0,8 ${f2(a.ankleHalf + 1)},4 L${f2(a.ankleHalf + 1)},8.5 Q0,12.5 ${f2(-a.ankleHalf - 1)},8.5 Z`} fill={shoeMat.base} stroke={ink} strokeWidth={detSw} />
        <circle cx={f2(s * 5)} cy={7} r="2" fill={shoeAcc.highlight} stroke={ink} strokeWidth={detSw * 0.7} />
        <path d={geo.sole} fill={shoeAcc.deep} stroke={ink} strokeWidth={sw * 0.85} />
      </g>
    );
  }

  if (id === 'sandalia') {
    const bare = buildLocalFootGeo(a, s, { inflate: 0.2, soleThick: 4.5 });
    return (
      <g>
        <path d={bare.upper} fill={skin.base} stroke={skin.ink} strokeWidth={sw} />
        <path d={bare.sole} fill={shoeMat.base} stroke={ink} strokeWidth={sw * 0.88} />
        <path d={`M${f2(bare.xl + 1)},${f2(bare.soleTopY - 4)} Q${f2(bare.cxFoot)},${f2(bare.soleTopY - 7)} ${f2(bare.xr - 1)},${f2(bare.soleTopY - 4)}`} fill="none" stroke={shoeMat.base} strokeWidth={sw * 1.45} />
        <path d={`M${f2(bare.xl + 1)},${f2(bare.soleTopY - 4)} Q${f2(bare.cxFoot)},${f2(bare.soleTopY - 7)} ${f2(bare.xr - 1)},${f2(bare.soleTopY - 4)}`} fill="none" stroke={ink} strokeWidth={detSw * 0.7} />
      </g>
    );
  }

  if (id === 'sapatilha') {
    const geo = buildLocalFootGeo(a, s, { inflate: 1.0, soleThick: 3.5 });
    return (
      <g>
        <path d={buildLocalFootGeo(a, s, { inflate: 0.2, soleThick: 0 }).upper} fill={skin.base} stroke="none" />
        <path d={`M${f2(geo.xl)},${f2(geo.soleTopY)} C${f2(geo.xl + 1)},13 ${f2(geo.xr - 1)},13 ${f2(geo.xr)},${f2(geo.soleTopY)} Q${f2(geo.cxFoot)},${f2(geo.soleTopY + 3)} ${f2(geo.xl)},${f2(geo.soleTopY)} Z`} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={geo.sole} fill={shoeMat.deep} stroke={ink} strokeWidth={detSw} />
        <circle cx={f2(geo.cxFoot)} cy={14} r="2.2" fill={shoeAcc.base} stroke={ink} strokeWidth={detSw * 0.75} />
      </g>
    );
  }

  // --- EXPANSÃO CULTURAL & ESTILOSA (FEET) ---
  if (id === 'geta_tabi') {
    const geo = buildLocalFootGeo(a, s, { inflate: 1.0, soleThick: 9.5 });
    return (
      <g>
        <path d={geo.upper} fill="#f8fafc" stroke={ink} strokeWidth={sw * 0.9} />
        <path d={`M${f2(geo.cxFoot)},11 L${f2(geo.xl + 2)},${f2(geo.soleTopY)} M${f2(geo.cxFoot)},11 L${f2(geo.xr - 2)},${f2(geo.soleTopY)}`} fill="none" stroke={shoeAcc.base} strokeWidth={sw * 1.4} />
        <path d={`M${f2(geo.xl - 1)},${f2(geo.soleTopY)} L${f2(geo.xr + 1)},${f2(geo.soleTopY)} L${f2(geo.xr + 1)},${f2(geo.soleTopY + 4.5)} L${f2(geo.xl - 1)},${f2(geo.soleTopY + 4.5)} Z`} fill="#92400e" stroke={ink} strokeWidth={sw * 0.85} />
        <rect x={f2(geo.xl + 2)} y={f2(geo.soleTopY + 4.5)} width="5" height="6" fill="#78350f" stroke={ink} strokeWidth={detSw * 0.8} />
        <rect x={f2(geo.xr - 7)} y={f2(geo.soleTopY + 4.5)} width="5" height="6" fill="#78350f" stroke={ink} strokeWidth={detSw * 0.8} />
      </g>
    );
  }
  if (id === 'babouche_jutti') {
    const geo = buildLocalFootGeo(a, s, { inflate: 1.4, soleThick: 4.0 });
    return (
      <g>
        <path d={buildLocalFootGeo(a, s, { inflate: 0.2, soleThick: 0 }).upper} fill={skin.base} stroke="none" />
        <path d={`M${f2(geo.xl)},${f2(geo.soleTopY)} C${f2(geo.xl + 1)},12 ${f2(geo.xr - 1)},12 ${f2(geo.xr + s * 4)},${f2(geo.soleTopY - 4)} Q${f2(geo.cxFoot)},${f2(geo.soleTopY + 5)} ${f2(geo.xl)},${f2(geo.soleTopY)} Z`} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={`M${f2(geo.cxFoot - 4)},${f2(geo.soleTopY - 3)} Q${f2(geo.cxFoot)},${f2(geo.soleTopY - 8)} ${f2(geo.cxFoot + 4)},${f2(geo.soleTopY - 3)}`} fill="none" stroke={shoeAcc.highlight} strokeWidth={detSw * 1.1} />
        <path d={geo.sole} fill={shoeMat.deep} stroke={ink} strokeWidth={detSw} />
      </g>
    );
  }
  if (id === 'mocassim_franjas') {
    const geo = buildLocalFootGeo(a, s, { inflate: 1.8, soleThick: 4.5 });
    return (
      <g>
        <path d={geo.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={`M${f2(geo.xl + 2)},${f2(geo.soleTopY - 4)} Q${f2(geo.cxFoot)},11 ${f2(geo.xr - 2)},${f2(geo.soleTopY - 4)}`} fill="none" stroke={shoeAcc.highlight} strokeWidth={detSw} strokeDasharray="2.5 2" />
        <path d={geo.sole} fill={shoeMat.deep} stroke={ink} strokeWidth={detSw} />
      </g>
    );
  }
  if (id === 'sandalia_gladiadora') {
    const bare = buildLocalFootGeo(a, s, { inflate: 0.2, soleThick: 4.5 });
    return (
      <g>
        <path d={bare.upper} fill={skin.base} stroke={skin.ink} strokeWidth={sw} />
        <path d={bare.sole} fill={shoeMat.deep} stroke={ink} strokeWidth={sw * 0.85} />
        <path d={`M${f2(bare.xl + 1)},${f2(bare.soleTopY - 3)} Q${f2(bare.cxFoot)},${f2(bare.soleTopY - 6)} ${f2(bare.xr - 1)},${f2(bare.soleTopY - 3)} M${f2(bare.xl + 2)},${f2(bare.soleTopY - 9)} Q${f2(bare.cxFoot)},${f2(bare.soleTopY - 12)} ${f2(bare.xr - 2)},${f2(bare.soleTopY - 9)}`} fill="none" stroke={shoeMat.base} strokeWidth={sw * 1.2} />
      </g>
    );
  }
  if (id === 'alpargata_huarache') {
    const geo = buildLocalFootGeo(a, s, { inflate: 1.2, soleThick: 5.5 });
    return (
      <g>
        <path d={geo.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={`M${f2(geo.xl + 2)},11 L${f2(geo.xr - 2)},${f2(geo.soleTopY - 1)} M${f2(geo.xr - 2)},11 L${f2(geo.xl + 2)},${f2(geo.soleTopY - 1)}`} fill="none" stroke={shoeAcc.highlight} strokeWidth={detSw} />
        <path d={geo.sole} fill="#d6b482" stroke={ink} strokeWidth={sw * 0.85} />
      </g>
    );
  }
  if (id === 'bota_western') {
    const geo = buildLocalFootGeo(a, s, { inflate: 2.0, soleThick: 7.5 });
    return (
      <g>
        <path d={geo.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={geo.toeCap} fill={shoeAcc.base} stroke={ink} strokeWidth={detSw} />
        <path d={geo.sole} fill="#451a03" stroke={ink} strokeWidth={sw * 0.88} />
      </g>
    );
  }
  if (id === 'bota_gotica_correntes') {
    const geo = buildLocalFootGeo(a, s, { inflate: 2.8, soleThick: 12.5 });
    return (
      <g>
        <path d={geo.upper} fill={shoeMat.deep} stroke={ink} strokeWidth={sw} />
        <path d={geo.sole} fill="#09090b" stroke={ink} strokeWidth={sw * 0.95} />
        <path d={`M${f2(geo.xl + 1)},${f2(geo.soleTopY + 5)} L${f2(geo.xr - 1)},${f2(geo.soleTopY + 5)}`} stroke="#cbd5e1" strokeWidth={detSw} strokeDasharray="3 3" />
      </g>
    );
  }
  if (id === 'sapatilha_fitas') {
    const geo = buildLocalFootGeo(a, s, { inflate: 1.0, soleThick: 3.5 });
    return (
      <g>
        <path d={buildLocalFootGeo(a, s, { inflate: 0.2, soleThick: 0 }).upper} fill={skin.base} stroke="none" />
        <path d={`M${f2(geo.xl)},${f2(geo.soleTopY)} C${f2(geo.xl + 1)},13 ${f2(geo.xr - 1)},13 ${f2(geo.xr)},${f2(geo.soleTopY)} Q${f2(geo.cxFoot)},${f2(geo.soleTopY + 3)} ${f2(geo.xl)},${f2(geo.soleTopY)} Z`} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
        <path d={geo.sole} fill={shoeMat.deep} stroke={ink} strokeWidth={detSw} />
        <path d={`M${f2(geo.cxFoot - 4)},12 L${f2(geo.cxFoot)},15 L${f2(geo.cxFoot + 4)},12`} fill="none" stroke={shoeAcc.base} strokeWidth={detSw * 1.2} />
      </g>
    );
  }

  // Default: tenis high-top foot
  const geo = buildLocalFootGeo(a, s, { inflate: 1.8, soleThick: 6.5 });
  return (
    <g>
      <path d={geo.upper} fill={shoeMat.base} stroke={ink} strokeWidth={sw} />
      <path d={geo.toeCap} fill="#F8FAFC" stroke={ink} strokeWidth={detSw} />
      <path d={geo.sole} fill="#F8FAFC" stroke={ink} strokeWidth={sw * 0.88} />
      {renderShaftLaces(1, 10, s, 2, shoeAcc.highlight, ink, sw)}
    </g>
  );
}
