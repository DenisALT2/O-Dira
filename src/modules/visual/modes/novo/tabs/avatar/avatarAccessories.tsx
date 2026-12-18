import type { CharacterAvatarConfig } from '../../../../../../core/types/vault';
import { deriveMaterialRamp } from '../../../../../../shared/utils/avatarColors';

export interface AccRenderCtx {
  c: CharacterAvatarConfig;
  uid: string;
  sw: number;
  name?: string;
  cropMode?: 'bust' | 'full';
}

/** Backdrops (20 rich atmospheric backgrounds fitting both 320×640 full-body and bust frames) */
export function renderBackdrop(ctx: AccRenderCtx, transparent: boolean) {
  const { c, uid, cropMode } = ctx;
  if (transparent || c.backdrop === 'transparente') return null;

  const isFull = cropMode === 'full';
  const bx = isFull ? -160 : 64;
  const by = isFull ? -80 : 12;
  const bw = isFull ? 640 : 192;
  const bh = isFull ? 800 : 192;
  const cx = bx + bw / 2; // 160
  const cy = by + bh / 2; // 320 (full) or 108 (bust)
  const sx = bw / 400;
  const sy = bh / 400;

  return (
    <g>
      <rect
        x={bx}
        y={by}
        width={bw}
        height={bh}
        fill={c.backdrop === 'solido' ? c.backdropColorA : `url(#bgGrad_${uid})`}
      />
      {c.backdrop === 'estudio' && (
        <g>
          <radialGradient id={`studioSpot_${uid}`} cx="50%" cy="38%" r="58%">
            <stop offset="0%" stopColor={c.backdropColorB} stopOpacity="0.92" />
            <stop offset="55%" stopColor={c.backdropColorA} stopOpacity="0.65" />
            <stop offset="100%" stopColor="#05070c" stopOpacity="0.95" />
          </radialGradient>
          <rect x={bx} y={by} width={bw} height={bh} fill={`url(#studioSpot_${uid})`} />
        </g>
      )}
      {c.backdrop === 'estrelas' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`}>
          <ellipse cx="200" cy="140" rx="180" ry="70" transform="rotate(-18 200 140)" fill={c.backdropColorB} opacity="0.28" filter={`url(#softBlur_${uid})`} />
          {[
            [42, 48, 2], [96, 32, 1.3], [156, 62, 1.6], [268, 42, 2.2], [338, 66, 1.5],
            [64, 126, 1.3], [352, 146, 2], [38, 224, 1.6], [364, 232, 1.2], [116, 88, 1.1],
            [298, 96, 1.2], [218, 28, 1.8], [312, 198, 1.4], [82, 276, 1.5], [344, 298, 1.6],
            [184, 52, 1], [68, 82, 1.1], [326, 118, 1.3],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.35 + (i % 5) * 0.14} />
          ))}
        </g>
      )}
      {c.backdrop === 'aurora' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`} filter={`url(#softBlur_${uid})`} opacity="0.45">
          <path d="M-20,160 C80,60 180,220 280,90 C340,20 390,80 420,110 L420,180 C340,140 280,240 160,170 C80,120 20,210 -20,190 Z" fill="#5eead4" />
          <path d="M-20,120 C90,190 210,40 320,130 C370,170 400,140 420,120 L420,60 C310,120 200,-10 80,110 Z" fill="#a78bfa" opacity="0.65" />
        </g>
      )}
      {c.backdrop === 'lua_cheia' && (
        <g transform={`translate(${cx},${by + bh * 0.44}) scale(${sx})`}>
          <circle cx="0" cy="0" r="144" fill="#fef3c7" opacity="0.12" filter={`url(#softBlur_${uid})`} />
          <circle cx="0" cy="0" r="102" fill="#f7eed2" opacity="0.9" />
          <circle cx="-34" cy="-28" r="22" fill="#d9cca8" opacity="0.38" />
          <circle cx="36" cy="24" r="26" fill="#d9cca8" opacity="0.3" />
          <circle cx="12" cy="-46" r="12" fill="#d9cca8" opacity="0.28" />
        </g>
      )}
      {c.backdrop === 'sol_poente' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`}>
          <circle cx="200" cy="236" r="120" fill="#fb923c" opacity="0.32" filter={`url(#softBlur_${uid})`} />
          <circle cx="200" cy="236" r="88" fill="#fdba74" opacity="0.52" />
          <rect x="0" y="282" width="400" height="118" fill="#09070d" opacity="0.45" />
          <line x1="0" y1="282" x2="400" y2="282" stroke="#fde68a" strokeOpacity="0.45" strokeWidth="1.5" />
        </g>
      )}
      {c.backdrop === 'nevoa' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`} filter={`url(#softBlur_${uid})`}>
          <ellipse cx="120" cy="310" rx="180" ry="70" fill="#e2e8f0" opacity="0.16" />
          <ellipse cx="300" cy="260" rx="160" ry="64" fill="#cbd5e1" opacity="0.12" />
          <ellipse cx="200" cy="120" rx="140" ry="50" fill={c.backdropColorB} opacity="0.3" />
        </g>
      )}
      {c.backdrop === 'montanhas' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`}>
          <polygon points="-10,400 72,216 154,312 248,184 342,294 410,224 410,400" fill="#000" opacity="0.26" />
          <polygon points="-10,400 42,268 128,348 214,252 318,344 410,278 410,400" fill="#000" opacity="0.42" />
        </g>
      )}
      {c.backdrop === 'floresta' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`} fill="#000" opacity="0.35">
          {[18, 56, 98, 294, 336, 378].map((x, i) => (
            <g key={x}>
              <polygon points={`${x - 36},400 ${x},${165 + (i % 3) * 32} ${x + 36},400`} />
              <polygon points={`${x - 28},310 ${x},${140 + (i % 3) * 30} ${x + 28},310`} />
            </g>
          ))}
        </g>
      )}
      {c.backdrop === 'catedral' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`}>
          <path d="M74,400 L74,174 C74,90 132,38 200,24 C268,38 326,90 326,174 L326,400 Z" fill="#ffffff" opacity="0.045" />
          <g stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.6" fill="none">
            <path d="M74,400 L74,174 C74,90 132,38 200,24 C268,38 326,90 326,174 L326,400" />
            <path d="M90,400 L90,178 C90,104 140,56 200,42 C260,56 310,104 310,178 L310,400" strokeWidth="1" />
            <circle cx="200" cy="128" r="56" />
            <circle cx="200" cy="128" r="32" />
            {Array.from({ length: 8 }, (_, i) => (
              <line key={i} x1="200" y1="72" x2="200" y2="184" transform={`rotate(${i * 22.5} 200 128)`} strokeOpacity="0.08" />
            ))}
          </g>
        </g>
      )}
      {c.backdrop === 'vitral' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`} stroke="#ffffff" strokeOpacity="0.18" strokeWidth="2" fill="none">
          <path d="M80,400 L80,170 Q80,40 200,22 Q320,40 320,170 L320,400" />
          <circle cx="200" cy="130" r="68" fill={c.backdropColorB} fillOpacity="0.22" />
          <circle cx="200" cy="130" r="38" />
          <line x1="200" y1="22" x2="200" y2="400" />
          <line x1="80" y1="220" x2="320" y2="220" />
        </g>
      )}
      {c.backdrop === 'pergaminho' && (
        <g pointerEvents="none">
          <rect x={bx} y={by} width={bw} height={bh} fill="#EFE7D8" opacity="0.24" />
        </g>
      )}
      {c.backdrop === 'neon_cidade' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`}>
          <g fill="#070a12" opacity="0.72">
            <rect x="10" y="190" width="52" height="210" />
            <rect x="68" y="140" width="46" height="260" />
            <rect x="290" y="156" width="48" height="244" />
            <rect x="344" y="204" width="48" height="196" />
          </g>
          <g stroke="#22d3ee" strokeOpacity="0.35" strokeWidth="1.2">
            <line x1="16" y1="210" x2="54" y2="210" />
            <line x1="76" y1="168" x2="106" y2="168" />
            <line x1="298" y1="184" x2="330" y2="184" />
            <line x1="352" y1="228" x2="384" y2="228" />
          </g>
          <line x1="72" y1="140" x2="72" y2="280" stroke="#ec4899" strokeOpacity="0.4" strokeWidth="2" />
          <line x1="336" y1="156" x2="336" y2="290" stroke="#22d3ee" strokeOpacity="0.4" strokeWidth="2" />
        </g>
      )}
      {c.backdrop === 'grade_cyber' && (
        <g stroke="#22d3ee" strokeOpacity="0.16" strokeWidth="1">
          {Array.from({ length: 11 }, (_, i) => (
            <line key={`vx${i}`} x1={bx + i * (bw / 10)} y1={by} x2={bx + i * (bw / 10)} y2={by + bh} />
          ))}
          {Array.from({ length: 11 }, (_, i) => (
            <line key={`hz${i}`} x1={bx} y1={by + i * (bw / 10)} x2={bx + bw} y2={by + i * (bw / 10)} />
          ))}
        </g>
      )}
      {c.backdrop === 'circulos' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`} fill="#ffffff" filter={`url(#softBlur_${uid})`}>
          <circle cx="70" cy="80" r="56" opacity="0.1" />
          <circle cx="336" cy="94" r="42" opacity="0.12" />
          <circle cx="316" cy="312" r="74" opacity="0.08" />
          <circle cx="64" cy="316" r="38" opacity="0.1" />
          <circle cx="152" cy="56" r="24" opacity="0.08" />
        </g>
      )}
      {c.backdrop === 'raios' && (
        <g fill="#ffffff" opacity="0.06" transform={`translate(${cx},${by + bh * 0.42})`}>
          {Array.from({ length: 14 }, (_, i) => (
            <polygon key={i} points="0,0 -14,-420 14,-420" transform={`rotate(${i * (360 / 14)})`} />
          ))}
        </g>
      )}
      {c.backdrop === 'xadrez' && (
        <g fill="#ffffff" opacity="0.05">
          {Array.from({ length: 8 }, (_, r) =>
            Array.from({ length: 8 }, (_, col) =>
              (r + col) % 2 === 0 ? (
                <rect
                  key={`${r}_${col}`}
                  x={bx + col * (bw / 8)}
                  y={by + r * (bw / 8)}
                  width={bw / 8}
                  height={bw / 8}
                />
              ) : null
            )
          )}
        </g>
      )}
      {c.backdrop === 'nuvens' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`} fill="#ffffff" opacity="0.14" filter={`url(#softBlur_${uid})`}>
          <ellipse cx="75" cy="95" rx="64" ry="24" />
          <ellipse cx="108" cy="84" rx="38" ry="20" />
          <ellipse cx="325" cy="128" rx="68" ry="26" />
          <ellipse cx="290" cy="116" rx="38" ry="20" />
          <ellipse cx="104" cy="310" rx="94" ry="28" />
          <ellipse cx="316" cy="325" rx="88" ry="26" />
        </g>
      )}
      {c.backdrop === 'listras' && (
        <g transform={`translate(${bx},${by}) scale(${sx},${sy})`} stroke="#ffffff" strokeOpacity="0.055" strokeWidth="18">
          {Array.from({ length: 14 }, (_, i) => (
            <line key={i} x1={i * 52 - 160} y1="0" x2={i * 52 + 180} y2="400" />
          ))}
        </g>
      )}
      {/* Subtle studio depth vignette covering dark/moody frames (never flat paper pergaminho) */}
      {c.backdrop !== 'solido' && c.backdrop !== 'pergaminho' && (
        <rect x={bx} y={by} width={bw} height={bh} fill={`url(#vig_${uid})`} opacity="0.42" />
      )}
    </g>
  );
}

/** Earrings attached cleanly to the realistic earlobes (x=130/270, y=208) */
export function renderEarrings(ctx: AccRenderCtx) {
  const { c } = ctx;
  if (c.earrings === 'nenhum' || c.ears === 'oculto') return null;
  const isTopAnimal = c.ears === 'gato' || c.ears === 'lobo' || c.ears === 'raposa' || c.ears === 'coelho';
  if (isTopAnimal) return null;
  const col = c.earringsColor || '#d4ad55';
  const mat = deriveMaterialRamp(col, c.outlineColor);

  return (
    <g fill={col} stroke={mat.ink} strokeWidth="0.9">
      {[-1, 1].map((s) => {
        const x = s < 0 ? 128 : 272;
        const y = 210;
        switch (c.earrings) {
          case 'argola':
            return <circle key={s} cx={x} cy={y + 7} r="6.5" fill="none" stroke={col} strokeWidth="2.3" />;
          case 'argola_dupla':
            return (
              <g key={s} fill="none" stroke={col}>
                <circle cx={x} cy={y + 7} r="6.5" strokeWidth="2" />
                <circle cx={x + s * 2} cy={y + 2} r="3.8" strokeWidth="1.5" />
              </g>
            );
          case 'ponto':
            return <circle key={s} cx={x} cy={y + 1} r="3.2" fill={mat.highlight} />;
          case 'gota':
            return (
              <g key={s}>
                <line x1={x} y1={y} x2={x} y2={y + 7} stroke={col} strokeWidth="1.2" />
                <path d={`M${x},${y + 6} C${x + 4.5},${y + 13} ${x + 4.5},${y + 18} ${x},${y + 19} C${x - 4.5},${y + 18} ${x - 4.5},${y + 13} ${x},${y + 6} Z`} />
              </g>
            );
          case 'cristal':
            return <polygon key={s} points={`${x},${y} ${x + 4.5},${y + 10} ${x},${y + 20} ${x - 4.5},${y + 10}`} />;
          case 'ear_cuff':
            return (
              <g key={s} fill="none" stroke={col} strokeWidth="2.2">
                <path d={`M${x + s * 2},${y - 16} Q${x + s * 7},${y - 13} ${x + s * 2},${y - 10}`} />
                <path d={`M${x + s * 1},${y - 6} Q${x + s * 5},${y - 3} ${x + s * 1},${y}`} />
              </g>
            );
          case 'estrela':
            return (
              <polygon
                key={s}
                points={`${x},${y + 1} ${x + 1.8},${y + 6.5} ${x + 7},${y + 8} ${x + 1.8},${y + 9.5} ${x},${y + 15} ${x - 1.8},${y + 9.5} ${x - 7},${y + 8} ${x - 1.8},${y + 6.5}`}
              />
            );
          case 'lua':
            return (
              <path
                key={s}
                d={`M${x + 2},${y + 2} A5.5,5.5 0 1 0 ${x + 2},${y + 14} A4,4 0 1 1 ${x + 2},${y + 2} Z`}
              />
            );
          case 'cruz':
            return (
              <g key={s}>
                <rect x={x - 1.4} y={y + 2} width="2.8" height="15" />
                <rect x={x - 5} y={y + 6} width="10" height="2.6" />
              </g>
            );
          case 'pena':
            return (
              <path
                key={s}
                d={`M${x},${y + 2} C${x + s * 6},${y + 12} ${x + s * 4},${y + 24} ${x + s * 1},${y + 29} C${x - s * 4},${y + 22} ${x - s * 3},${y + 12} ${x},${y + 2} Z`}
              />
            );
          case 'corrente':
            return (
              <g key={s}>
                <circle cx={x - s * 1} cy={y - 6} r="1.9" />
                <circle cx={x} cy={y} r="2.1" />
                <circle cx={x + s * 1} cy={y + 6} r="1.8" />
              </g>
            );
          case 'argolas_grandes':
            return (
              <circle
                key={s}
                cx={x + s * 2}
                cy={y + 16}
                r="14"
                fill="none"
                stroke={col}
                strokeWidth="3.2"
              />
            );
          case 'brinco_penas':
            return (
              <g key={s}>
                <line x1={x} y1={y} x2={x + s * 2} y2={y + 24} stroke={mat.ink} strokeWidth="1.2" />
                <path
                  d={`M${x + s * 2},${y + 6} C${x + s * 9},${y + 14} ${x + s * 8},${y + 26} ${x + s * 2},${y + 32} C${x - s * 4},${y + 26} ${x - s * 5},${y + 14} ${x + s * 2},${y + 6} Z`}
                  fill={col}
                  stroke={mat.ink}
                  strokeWidth="1.1"
                />
              </g>
            );
          default:
            return null;
        }
      })}
    </g>
  );
}

/** Eyewear / Visors / Eye-patches aligned to new eye baseline (y=180, x=170 / 230) */
export function renderGlasses(ctx: AccRenderCtx) {
  const { c } = ctx;
  if (c.glasses === 'nenhum') return null;
  const col = c.glassesColor || '#d4ad55';
  const ey = 180 + c.eyeOffsetY;
  const lx = 170 - c.eyeSpacing * 0.6;
  const rx = 230 + c.eyeSpacing * 0.6;

  return (
    <g>
      {c.glasses === 'redondo_fino' && (
        <g stroke={col} strokeWidth="1.6" fill="#ffffff" fillOpacity="0.06">
          <circle cx={lx} cy={ey} r="18" />
          <circle cx={rx} cy={ey} r="18" />
          <path d={`M${lx + 18},${ey - 1} Q200,${ey - 6} ${rx - 18},${ey - 1}`} fill="none" />
          <line x1={lx - 18} y1={ey - 2} x2="134" y2={ey - 5} />
          <line x1={rx + 18} y1={ey - 2} x2="266" y2={ey - 5} />
          <path d={`M${lx - 9},${ey - 9} L${lx - 3},${ey - 3} M${rx - 9},${ey - 9} L${rx - 3},${ey - 3}`} stroke="#ffffff" strokeWidth="1.5" opacity="0.35" strokeLinecap="round" />
        </g>
      )}
      {c.glasses === 'redondo' && (
        <g stroke={col} strokeWidth="2.8" fill="#ffffff" fillOpacity="0.07">
          <circle cx={lx} cy={ey} r="18.5" />
          <circle cx={rx} cy={ey} r="18.5" />
          <path d={`M${lx + 18},${ey} Q200,${ey - 5} ${rx - 18},${ey}`} fill="none" />
          <line x1={lx - 18} y1={ey - 2} x2="134" y2={ey - 5} />
          <line x1={rx + 18} y1={ey - 2} x2="266" y2={ey - 5} />
        </g>
      )}
      {c.glasses === 'retangular' && (
        <g stroke={col} strokeWidth="2.5" fill="#ffffff" fillOpacity="0.07">
          <rect x={lx - 20} y={ey - 12} width="40" height="24" rx="4" />
          <rect x={rx - 20} y={ey - 12} width="40" height="24" rx="4" />
          <line x1={lx + 20} y1={ey - 2} x2={rx - 20} y2={ey - 2} />
          <line x1={lx - 20} y1={ey - 3} x2="134" y2={ey - 6} />
          <line x1={rx + 20} y1={ey - 3} x2="266" y2={ey - 6} />
        </g>
      )}
      {c.glasses === 'octagonal' && (
        <g stroke={col} strokeWidth="1.8" fill="#ffffff" fillOpacity="0.06">
          {[lx, rx].map((cx) => (
            <polygon
              key={cx}
              points={`${cx - 10},${ey - 15} ${cx + 10},${ey - 15} ${cx + 18},${ey - 7} ${cx + 18},${ey + 7} ${cx + 10},${ey + 15} ${cx - 10},${ey + 15} ${cx - 18},${ey + 7} ${cx - 18},${ey - 7}`}
            />
          ))}
          <line x1={lx + 18} y1={ey - 2} x2={rx - 18} y2={ey - 2} />
        </g>
      )}
      {c.glasses === 'meia_armacao' && (
        <g stroke={col} fill="none">
          <path d={`M${lx - 20},${ey - 11} L${lx + 20},${ey - 11}`} strokeWidth="3.2" strokeLinecap="round" />
          <path d={`M${rx - 20},${ey - 11} L${rx + 20},${ey - 11}`} strokeWidth="3.2" strokeLinecap="round" />
          <path d={`M${lx - 18},${ey - 11} L${lx - 17},${ey + 7} Q${lx},${ey + 12} ${lx + 17},${ey + 7} L${lx + 18},${ey - 11}`} strokeWidth="0.9" opacity="0.55" />
          <path d={`M${rx - 18},${ey - 11} L${rx - 17},${ey + 7} Q${rx},${ey + 12} ${rx + 17},${ey + 7} L${rx + 18},${ey - 11}`} strokeWidth="0.9" opacity="0.55" />
          <line x1={lx + 18} y1={ey - 7} x2={rx - 18} y2={ey - 7} strokeWidth="1.6" />
        </g>
      )}
      {c.glasses === 'gatinho' && (
        <g stroke={col} strokeWidth="2.6" fill="#ffffff" fillOpacity="0.06">
          <path d={`M${lx - 22},${ey - 13} Q${lx},${ey - 10} ${lx + 18},${ey - 8} C${lx + 18},${ey + 10} ${lx - 14},${ey + 14} ${lx - 22},${ey - 13} Z`} />
          <path d={`M${rx + 22},${ey - 13} Q${rx},${ey - 10} ${rx - 18},${ey - 8} C${rx - 18},${ey + 10} ${rx + 14},${ey + 14} ${rx + 22},${ey - 13} Z`} />
          <line x1={lx + 18} y1={ey - 6} x2={rx - 18} y2={ey - 6} />
        </g>
      )}
      {c.glasses === 'aviador' && (
        <g stroke={col} strokeWidth="2" fill="#0f172a" fillOpacity="0.58">
          <path d={`M${lx - 20},${ey - 11} L${lx + 18},${ey - 11} C${lx + 18},${ey + 12} ${lx + 4},${ey + 17} ${lx - 4},${ey + 17} C${lx - 16},${ey + 17} ${lx - 22},${ey + 4} ${lx - 20},${ey - 11} Z`} />
          <path d={`M${rx - 18},${ey - 11} L${rx + 20},${ey - 11} C${rx + 22},${ey + 4} ${rx + 16},${ey + 17} ${rx + 4},${ey + 17} C${rx - 4},${ey + 17} ${rx - 18},${ey + 12} ${rx - 18},${ey - 11} Z`} />
          <line x1={lx + 14} y1={ey - 11} x2={rx - 14} y2={ey - 11} />
          <line x1={lx + 18} y1={ey - 5} x2={rx - 18} y2={ey - 5} strokeWidth="1.4" />
        </g>
      )}
      {c.glasses === 'escuro' && (
        <g stroke={col} strokeWidth="2.4">
          <rect x={lx - 21} y={ey - 12} width="42" height="24" rx="6" fill="#090c12" fillOpacity="0.92" />
          <rect x={rx - 21} y={ey - 12} width="42" height="24" rx="6" fill="#090c12" fillOpacity="0.92" />
          <path d={`M${lx - 14},${ey - 8} L${lx - 4},${ey + 8} M${rx - 14},${ey - 8} L${rx - 4},${ey + 8}`} stroke="#ffffff" strokeWidth="2.6" opacity="0.22" />
          <line x1={lx + 21} y1={ey - 3} x2={rx - 21} y2={ey - 3} />
        </g>
      )}
      {c.glasses === 'monoculo' && (
        <g>
          <circle cx={rx} cy={ey} r="18" fill="#ffffff" fillOpacity="0.08" stroke={col} strokeWidth="2.2" />
          <path d={`M${rx + 17},${ey + 5} Q${rx + 26},${ey + 42} ${rx + 18},${ey + 78}`} fill="none" stroke={col} strokeWidth="1.2" strokeDasharray="2.5 2.5" />
        </g>
      )}
      {c.glasses === 'oculos_testa' && (
        <g transform="translate(0,-42)">
          <path d="M128,176 Q200,164 272,176" fill="none" stroke="#3d2215" strokeWidth="8" />
          <circle cx="174" cy="172" r="16" fill="#1e293b" stroke={col} strokeWidth="4" />
          <circle cx="226" cy="172" r="16" fill="#1e293b" stroke={col} strokeWidth="4" />
          <circle cx="170" cy="168" r="5" fill="#7dd3fc" opacity="0.45" />
          <circle cx="222" cy="168" r="5" fill="#7dd3fc" opacity="0.45" />
        </g>
      )}
      {c.glasses === 'visor' && (
        <g>
          <path
            d={`M136,${ey - 13} L264,${ey - 13} L258,${ey + 7} L214,${ey + 9} L200,${ey + 4} L186,${ey + 9} L142,${ey + 7} Z`}
            fill={col}
            fillOpacity="0.28"
            stroke={col}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <line x1="148" y1={ey - 7} x2="206" y2={ey - 7} stroke="#ffffff" strokeWidth="1.5" opacity="0.55" strokeLinecap="round" />
        </g>
      )}
      {c.glasses === 'tapa_olho' && (
        <g>
          <line x1="136" y1={ey - 22} x2="256" y2={ey + 18} stroke={col} strokeWidth="3.5" />
          <path d={`M${lx - 18},${ey - 10} Q${lx},${ey - 16} ${lx + 18},${ey - 10} C${lx + 16},${ey + 12} ${lx + 6},${ey + 16} ${lx},${ey + 16} C${lx - 8},${ey + 16} ${lx - 16},${ey + 10} ${lx - 18},${ey - 10} Z`} fill={col} stroke="#090c12" strokeWidth="1.4" />
        </g>
      )}
      {c.glasses === 'meia_mascara' && (
        <g>
          <path d="M136,214 Q200,204 264,214 L256,246 Q200,264 144,246 Z" fill={col} stroke="#090c12" strokeWidth="1.4" />
          <path d="M136,214 L128,196 M264,214 L272,196" stroke={col} strokeWidth="2.4" />
          <path d="M174,230 L200,236 L226,230" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.25" />
        </g>
      )}
      {c.glasses === 'coracao' && (
        <g stroke={col} strokeWidth="2.4" fill={col} fillOpacity="0.14">
          {[lx, rx].map((cx) => (
            <path
              key={cx}
              d={`M${cx},${ey + 15} C${cx - 22},${ey + 1} ${cx - 18},${ey - 16} ${cx},${ey - 6} C${cx + 18},${ey - 16} ${cx + 22},${ey + 1} ${cx},${ey + 15} Z`}
            />
          ))}
          <line x1={lx + 14} y1={ey - 3} x2={rx - 14} y2={ey - 3} />
        </g>
      )}
      {c.glasses === 'goggles_olhos' && (
        <g>
          <path d={`M124,${ey - 2} L${lx - 20},${ey - 2} M${rx + 20},${ey - 2} L276,${ey - 2}`} stroke="#3b2618" strokeWidth="7" />
          {[lx, rx].map((gx) => (
            <g key={gx}>
              <circle cx={gx} cy={ey} r="21" fill="#2b1e14" stroke="#18100a" strokeWidth="2" />
              <circle cx={gx} cy={ey} r="17" fill="#a8763e" stroke="#452b14" strokeWidth="2" />
              <circle cx={gx} cy={ey} r="12.5" fill={col} fillOpacity="0.45" stroke="#fde68a" strokeWidth="1.2" />
              <path d={`M${gx - 7},${ey - 6} L${gx + 2},${ey - 10}`} stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            </g>
          ))}
          <rect x="191" y={ey - 4} width="18" height="8" rx="3" fill="#a8763e" stroke="#452b14" strokeWidth="1.6" />
        </g>
      )}
      {c.glasses === 'viseira_cyberpunk' && (
        <g>
          <path
            d={`M126,${ey - 13} Q200,${ey - 20} 274,${ey - 13} L268,${ey + 11} Q200,${ey + 18} 132,${ey + 11} Z`}
            fill={col}
            fillOpacity="0.48"
            stroke="#0f172a"
            strokeWidth="2.8"
          />
          <path d={`M142,${ey - 6} Q200,${ey - 11} 258,${ey - 6}`} fill="none" stroke="#ffffff" strokeWidth="2" opacity="0.65" />
          <line x1="150" y1={ey + 3} x2="250" y2={ey + 3} stroke="#38bdf8" strokeWidth="1.5" opacity="0.85" />
        </g>
      )}
    </g>
  );
}

/** Headgear IDs that fully cover hair underneath (used by hideHairUnderHeadgear: 'auto') */
export const FULL_COVERAGE_HEADGEAR = new Set([
  'hijab',
  'hijab_justo',
  'khimar',
  'lenco_queixo',
  'turbante_oja',
  'gele_festivo',
  'durag',
  'capuz_erguido',
]);

/** Headgear (diadems, crowns, horns, hats, hoods, halos, headphones) */
export function renderHeadgear(ctx: AccRenderCtx) {
  const { c, uid, sw } = ctx;
  if (c.headgear === 'nenhum') return null;
  const col = c.headgearColor || '#d4ad55';
  const mat = deriveMaterialRamp(col, c.outlineColor);

  return (
    <g transform={`translate(0,${c.hairOffsetY})`} stroke={mat.ink} strokeWidth={sw * 0.8} strokeLinejoin="round">
      {c.headgear === 'tiara' && (
        <g>
          <path d="M140,120 Q200,98 260,120" fill="none" stroke={mat.highlight} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M156,114 Q200,104 244,114" fill="none" stroke={mat.base} strokeWidth="1.4" />
          <path d="M204,98 A9,9 0 1 0 204,116 A6.8,6.8 0 1 1 204,98 Z" fill={mat.highlight} stroke={mat.ink} strokeWidth="0.9" />
          <circle cx="200" cy="116" r="3" fill={c.eyeColorLeft} stroke={mat.highlight} strokeWidth="1" />
        </g>
      )}
      {c.headgear === 'coroa' && (
        <g>
          <path d="M152,102 L144,62 L174,82 L200,48 L226,82 L256,62 L248,102 Q200,110 152,102 Z" fill={mat.base} />
          <path d="M154,96 Q200,104 246,96" fill="none" stroke={mat.highlight} strokeWidth="2.2" />
          <circle cx="200" cy="78" r="4.5" fill={c.eyeColorLeft} stroke={mat.highlight} strokeWidth="1" />
          <circle cx="170" cy="90" r="3" fill="#dc2626" stroke="none" />
          <circle cx="230" cy="90" r="3" fill="#dc2626" stroke="none" />
        </g>
      )}
      {c.headgear === 'coroa_espinhos' && (
        <g stroke={mat.base} fill="none" strokeLinecap="round">
          <path d="M132,114 Q200,92 268,114" strokeWidth="4" />
          <path d="M136,110 Q200,100 264,110" strokeWidth="2.2" stroke={mat.deep} />
          {[148, 174, 200, 226, 252].map((x, i) => (
            <path key={x} d={`M${x},${106 - (i === 2 ? 4 : 0)} L${x + (i < 2 ? -6 : i > 2 ? 6 : 0)},${84 - (i === 2 ? 12 : 0)}`} strokeWidth="2.4" />
          ))}
        </g>
      )}
      {c.headgear === 'aureola' && (
        <g>
          <ellipse cx="200" cy="48" rx="64" ry="13" fill="none" stroke={col} strokeWidth="10" opacity="0.25" filter={`url(#softBlur_${uid})`} />
          <ellipse cx="200" cy="48" rx="64" ry="13" fill="none" stroke={col} strokeWidth="4.2" />
          <ellipse cx="200" cy="48" rx="64" ry="13" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.7" />
        </g>
      )}
      {c.headgear === 'chifres_demo' && (
        <g>
          <path d="M150,94 C118,86 96,58 112,26 C122,46 138,62 162,74 Z" fill={mat.base} />
          <path d="M250,94 C282,86 304,58 288,26 C278,46 262,62 238,74 Z" fill={mat.base} />
          <path d="M142,84 Q122,70 116,46 M258,84 Q278,70 284,46" fill="none" stroke={mat.highlight} strokeWidth="2" opacity="0.45" />
        </g>
      )}
      {c.headgear === 'chifres_oni' && (
        <g>
          <path d="M158,92 L144,50 L174,80 Z" fill={mat.base} />
          <path d="M242,92 L256,50 L226,80 Z" fill={mat.base} />
          <path d="M154,74 L164,70 M246,74 L236,70" stroke={mat.highlight} strokeWidth="1.6" opacity="0.55" />
        </g>
      )}
      {c.headgear === 'chifres_cervo' && (
        <g stroke={mat.base} fill="none" strokeLinecap="round">
          <path d="M152,92 C126,64 110,42 106,14 M124,62 L92,54 M114,42 L132,26 M136,74 L148,54" strokeWidth="5.5" />
          <path d="M248,92 C274,64 290,42 294,14 M276,62 L308,54 M286,42 L268,26 M264,74 L252,54" strokeWidth="5.5" />
          <path d="M152,92 C126,64 110,42 106,14 M248,92 C274,64 290,42 294,14" stroke={mat.highlight} strokeWidth="1.6" opacity="0.4" />
        </g>
      )}
      {c.headgear === 'capuz_erguido' && (
        <g>
          <path d="M108,296 C92,202 106,66 200,48 C294,66 308,202 292,296 L264,296 C276,204 268,108 200,88 C132,108 124,204 136,296 Z" fill={mat.base} />
          <path d="M132,276 C122,196 132,106 200,88 C268,106 278,196 268,276" fill="none" stroke={mat.deep} strokeWidth="5" opacity="0.6" />
        </g>
      )}
      {c.headgear === 'elmo_aberto' && (
        <g>
          <path d="M124,166 C120,90 156,60 200,60 C244,60 280,90 276,166 L262,140 C246,122 220,114 200,126 C180,114 154,122 138,140 Z" fill={mat.base} />
          <path d="M196,60 L204,60 L202,138 L198,138 Z" fill={mat.highlight} />
          <path d="M130,136 Q200,112 270,136" fill="none" stroke="#d4ad55" strokeWidth="3.5" />
        </g>
      )}
      {c.headgear === 'boina' && (
        <g>
          <path d="M118,122 C110,74 166,46 232,60 C272,68 292,98 274,122 Q200,98 118,122 Z" fill={mat.base} />
          <path d="M126,118 Q200,96 268,118" fill="none" stroke={mat.deep} strokeWidth="3" />
          <path d="M214,56 L220,42" stroke={mat.ink} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {c.headgear === 'touca' && (
        <g>
          <path d="M122,126 C122,68 158,52 200,52 C242,52 278,68 278,126 Z" fill={mat.base} />
          <rect x="118" y="106" width="164" height="22" rx="9" fill={mat.shade} />
          {[-56, -28, 0, 28, 56].map((dx) => (
            <line key={dx} x1={200 + dx} y1="108" x2={200 + dx} y2="126" stroke={mat.deep} strokeWidth="1.5" opacity="0.55" />
          ))}
        </g>
      )}
      {c.headgear === 'chapeu_bruxa' && (
        <g>
          <ellipse cx="200" cy="112" rx="122" ry="24" fill={mat.deep} />
          <path d="M142,108 L184,18 L244,44 L220,60 L258,108 Q200,118 142,108 Z" fill={mat.base} />
          <path d="M145,100 Q200,112 255,100" fill="none" stroke="#d4ad55" strokeWidth="6" />
          <rect x="192" y="99" width="16" height="12" rx="2" fill="#d4ad55" />
        </g>
      )}
      {c.headgear === 'chapeu_vaqueiro' && (
        <g>
          <path d="M84,116 Q140,132 200,124 Q260,132 316,116 Q266,94 200,96 Q134,94 84,116 Z" fill={mat.deep} />
          <path d="M144,108 C148,70 164,54 186,58 L200,64 L214,58 C236,54 252,70 256,108 Q200,118 144,108 Z" fill={mat.base} />
          <path d="M146,100 Q200,110 254,100" fill="none" stroke="#d4ad55" strokeWidth="5" />
        </g>
      )}
      {c.headgear === 'cartola' && (
        <g>
          <ellipse cx="200" cy="108" rx="92" ry="15" fill={mat.deep} />
          <path d="M150,106 L144,26 Q200,18 256,26 L250,106 Q200,114 150,106 Z" fill={mat.base} />
          <path d="M149,92 Q200,100 251,92 L250,104 Q200,112 150,104 Z" fill={c.outfitAccent || '#8f242c'} />
        </g>
      )}
      {c.headgear === 'bandana_testa' && (
        <g>
          <path d="M126,126 Q200,108 274,126 L276,142 Q200,124 124,142 Z" fill={mat.base} />
          <path d="M270,134 L304,148 L294,162 L268,144 Z" fill={mat.shade} />
        </g>
      )}
      {c.headgear === 'veus' && (
        <g fill={col} fillOpacity="0.28" stroke={col} strokeWidth="1.2">
          <path d="M120,106 Q200,66 280,106 C324,186 336,304 328,408 L292,408 C296,304 286,184 264,116 Q200,90 136,116 C114,184 104,304 108,408 L72,408 C64,304 76,186 120,106 Z" />
        </g>
      )}
      {c.headgear === 'fone' && (
        <g>
          <path d="M118,174 C112,86 154,54 200,54 C246,54 288,86 282,174" fill="none" stroke={mat.base} strokeWidth="10" strokeLinecap="round" />
          <rect x="108" y="160" width="22" height="44" rx="9" fill={mat.base} />
          <rect x="270" y="160" width="22" height="44" rx="9" fill={mat.base} />
          <rect x="112" y="170" width="5" height="24" rx="2" fill={c.glassesColor || '#7dd3fc'} stroke="none" />
          <rect x="283" y="170" width="5" height="24" rx="2" fill={c.glassesColor || '#7dd3fc'} stroke="none" />
        </g>
      )}
      {c.headgear === 'orelhas_cyber' && (
        <g>
          <path d="M138,110 L118,46 L134,54 L154,96 Z" fill={mat.base} />
          <path d="M262,110 L282,46 L266,54 L246,96 Z" fill={mat.base} />
          <line x1="126" y1="60" x2="144" y2="96" stroke="#7dd3fc" strokeWidth="2.5" />
          <line x1="274" y1="60" x2="256" y2="96" stroke="#7dd3fc" strokeWidth="2.5" />
        </g>
      )}
      {c.headgear === 'laco_topo' && (
        <g fill={mat.base}>
          <path d="M200,82 C164,46 124,48 128,82 C124,108 164,106 200,82 Z" />
          <path d="M200,82 C236,46 276,48 272,82 C276,108 236,106 200,82 Z" />
          <circle cx="200" cy="82" r="10" fill={mat.highlight} />
        </g>
      )}
      {c.headgear === 'flores' && (
        <g>
          {[148, 174, 200, 226, 252].map((x, i) => {
            const y = 104 - Math.cos(((i - 2) / 2) * 1.1) * 12;
            return (
              <g key={x} transform={`translate(${x},${y})`}>
                <ellipse cx="-10" cy="3" rx="6" ry="3" fill="#2d8a64" stroke="none" />
                <ellipse cx="10" cy="3" rx="6" ry="3" fill="#2d8a64" stroke="none" />
                <circle r="8.5" fill={i % 2 === 0 ? mat.base : mat.highlight} stroke={mat.ink} strokeWidth="0.9" />
                <circle r="3" fill="#fde68a" stroke="none" />
              </g>
            );
          })}
        </g>
      )}
      {c.headgear === 'presas_presilha' && (
        <g stroke={mat.highlight} strokeWidth="3.2" strokeLinecap="round">
          <line x1="234" y1="122" x2="256" y2="136" />
          <line x1="256" y1="122" x2="234" y2="136" />
        </g>
      )}
      {c.headgear === 'touca_pompom' && (
        <g>
          <circle cx="200" cy="40" r="14" fill={mat.deep} />
          <path d="M122,126 C122,68 158,48 200,48 C242,48 278,68 278,126 Z" fill={mat.base} />
          <rect x="118" y="106" width="164" height="22" rx="9" fill={mat.shade} />
          {[-44, -22, 0, 22, 44].map((dx) => (
            <line key={dx} x1={200 + dx} y1="54" x2={200 + dx * 1.15} y2="124" stroke={mat.deep} strokeWidth="1.4" opacity="0.45" />
          ))}
        </g>
      )}
      {c.headgear === 'ushanka' && (
        <g>
          <path d="M124,112 C122,64 156,48 200,48 C244,48 278,64 276,112 Z" fill={mat.deep} />
          <path d="M116,112 L114,202 Q126,210 138,200 L142,118 Z M284,112 L286,202 Q274,210 262,200 L258,118 Z" fill={mat.base} />
          <rect x="134" y="68" width="132" height="36" rx="10" fill={mat.highlight} />
        </g>
      )}
      {c.headgear === 'boina_jornaleiro' && (
        <g>
          <path d="M118,118 C118,74 156,56 200,56 C244,56 282,74 282,118 Z" fill={mat.base} />
          <path d="M128,114 Q200,98 272,114 Q248,130 200,126 Q152,130 128,114 Z" fill={mat.shade} />
        </g>
      )}
      {c.headgear === 'quepe_plano' && (
        <g>
          <path d="M126,114 C128,74 162,60 200,60 C238,60 272,74 274,114 Z" fill={mat.base} />
          <path d="M124,104 Q200,92 276,104 L274,116 Q200,104 126,116 Z" fill={mat.deep} />
        </g>
      )}
      {c.headgear === 'chapeu_palha' && (
        <g>
          <ellipse cx="200" cy="116" rx="116" ry="18" fill={mat.shade} />
          <path d="M148,112 C152,72 172,58 200,58 C228,58 248,72 252,112 Q200,120 148,112 Z" fill={mat.base} />
          <path d="M149,104 Q200,114 251,104" fill="none" stroke={mat.ink} strokeWidth="4" />
        </g>
      )}
      {c.headgear === 'bone_6painel' && (
        <g>
          <path d="M124,120 C124,72 158,54 200,54 C242,54 276,72 276,120 Z" fill={mat.base} />
          <path d="M124,118 Q200,98 276,118 Q242,134 200,128 Q158,134 124,118 Z" fill={mat.shade} />
          <circle cx="200" cy="54" r="4" fill={mat.highlight} />
        </g>
      )}
      {(c.headgear === 'hijab' || c.headgear === 'hijab_justo') && (
        <g>
          <path d="M118,176 C116,96 154,64 200,64 C246,64 284,96 282,176 C284,224 276,262 248,278 Q200,296 152,278 C124,262 116,224 118,176 Z" fill={mat.base} />
          <path d="M140,174 C140,114 166,88 200,88 C234,88 260,114 260,174 C260,214 236,244 200,246 C164,244 140,214 140,174 Z" fill="none" stroke={mat.ink} strokeWidth={sw * 0.75} />
          {c.headgear === 'hijab' && (
            <path d="M138,250 Q200,276 262,250" fill="none" stroke={mat.deep} strokeWidth="2.4" opacity="0.6" />
          )}
        </g>
      )}
      {c.headgear === 'flor_lateral' && (
        <g transform="translate(262,130)">
          <ellipse cx="-14" cy="-8" rx="9" ry="4.5" transform="rotate(-24 -14 -8)" fill="#4d6b3c" />
          <ellipse cx="12" cy="8" rx="9" ry="4.5" transform="rotate(24 12 8)" fill="#4d6b3c" />
          <circle cx="-9" cy="0" r="7.5" fill={mat.base} />
          <circle cx="9" cy="0" r="7.5" fill={mat.base} />
          <circle cx="0" cy="-9" r="7.5" fill={mat.base} />
          <circle cx="0" cy="9" r="7.5" fill={mat.base} />
          <circle cx="0" cy="0" r="5" fill="#e8a738" />
        </g>
      )}
      {c.headgear === 'faixa_larga' && (
        <path d="M126,124 Q200,90 274,124 L276,144 Q200,110 124,144 Z" fill={mat.base} />
      )}
      {c.headgear === 'lacinhos_duplos' && (
        <g fill={mat.base}>
          <polygon points="122,138 134,144 122,150" />
          <polygon points="146,138 134,144 146,150" />
          <polygon points="278,138 266,144 278,150" />
          <polygon points="254,138 266,144 254,150" />
        </g>
      )}
      {c.headgear === 'broto_flor' && (
        <g>
          <path d="M200,72 Q208,46 220,38" fill="none" stroke="#4d6b3c" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="192" cy="54" rx="11" ry="5" transform="rotate(-24 192 54)" fill="#6f8752" />
          <circle cx="222" cy="36" r="10" fill={mat.highlight} />
          <circle cx="222" cy="36" r="4" fill="#e8a738" />
        </g>
      )}
      {c.headgear === 'cogumelo' && (
        <g>
          <path d="M114,116 C128,60 272,60 286,116 Q200,130 114,116 Z" fill="#c94635" />
          <path d="M126,114 Q200,124 274,114" fill="none" stroke={mat.base} strokeWidth="8" />
          <ellipse cx="164" cy="84" rx="12" ry="7" fill={mat.highlight} stroke="none" />
          <ellipse cx="228" cy="88" rx="14" ry="8" fill={mat.highlight} stroke="none" />
          <circle cx="196" cy="72" r="7" fill={mat.highlight} stroke="none" />
        </g>
      )}
      {c.headgear === 'fitas_laterais' && (
        <g stroke={mat.ink} strokeWidth={sw * 0.72} fill={mat.base}>
          <path d="M126,144 C112,174 114,202 122,222 L128,218 C122,198 122,174 134,148 Z" />
          <path d="M274,144 C288,174 286,202 278,222 L272,218 C278,198 278,174 266,148 Z" />
        </g>
      )}
      {c.headgear === 'laco_largo' && (
        <g fill={mat.base}>
          <path d="M200,82 C158,52 128,58 134,88 C142,108 174,102 200,86 Z" />
          <path d="M200,82 C242,52 272,58 266,88 C258,108 226,102 200,86 Z" />
          <rect x="192" y="75" width="16" height="14" rx="4" fill={mat.highlight} />
        </g>
      )}
      {c.headgear === 'khimar' && (
        <g fill={mat.base}>
          <path d="M200,64 C132,64 102,126 106,214 L88,334 Q200,368 312,334 L294,214 C298,126 268,64 200,64 Z M200,110 C244,110 264,148 260,196 C256,236 232,262 200,264 C168,262 144,236 140,196 C136,148 156,110 200,110 Z" fillRule="evenodd" />
          <path d="M134,264 Q200,294 266,264 M118,300 Q200,328 282,300" fill="none" stroke={mat.shade} strokeWidth={sw * 0.9} />
        </g>
      )}
      {c.headgear === 'veu_mantilha' && (
        <g>
          <path d="M200,62 C136,64 104,116 98,214 L86,318 Q128,332 148,308 C144,230 144,154 166,112 Q200,98 234,112 C256,154 256,230 252,308 Q272,332 314,318 L302,214 C296,116 264,64 200,62 Z" fill={mat.base} fillOpacity="0.62" />
          <path d="M132,128 Q200,94 268,128" fill="none" stroke={mat.highlight} strokeWidth={sw * 0.9} strokeDasharray="4 3" />
        </g>
      )}
      {c.headgear === 'lenco_queixo' && (
        <g fill={mat.base}>
          <path d="M200,68 C140,68 112,118 116,192 C122,232 156,262 200,268 C244,262 278,232 284,192 C288,118 260,68 200,68 Z M200,108 C242,108 264,144 260,192 C256,230 232,254 200,256 C168,254 144,230 140,192 C136,144 158,108 200,108 Z" fillRule="evenodd" />
          <path d="M192,262 L176,294 L196,286 L200,266 L204,286 L224,294 L208,262 Z" fill={mat.shade} />
        </g>
      )}
      {c.headgear === 'turbante_oja' && (
        <g fill={mat.base}>
          <path d="M118,144 C106,86 142,40 200,38 C258,40 294,86 282,144 Q244,116 200,114 Q156,116 118,144 Z" />
          <path d="M126,120 C156,82 214,66 274,98" fill="none" stroke={mat.ink} strokeWidth={sw * 0.9} />
          <path d="M132,96 C174,64 232,68 278,120" fill="none" stroke={mat.ink} strokeWidth={sw * 0.9} />
          <ellipse cx="200" cy="64" rx="34" ry="22" fill={mat.highlight} />
          <path d="M178,64 Q200,48 222,64" fill="none" stroke={mat.ink} strokeWidth={sw * 0.8} />
        </g>
      )}
      {c.headgear === 'gele_festivo' && (
        <g fill={mat.base}>
          <path d="M118,144 C92,82 114,24 200,18 C286,24 308,82 282,144 Q242,114 200,112 Q158,114 118,144 Z" />
          <path d="M108,94 Q200,56 292,94 M114,68 Q200,32 286,68 M120,120 Q200,88 280,120" fill="none" stroke={mat.ink} strokeWidth={sw * 0.85} />
          <path d="M110,94 C94,70 100,40 124,38 L142,64 Z" fill={mat.shade} />
          <path d="M290,94 C306,70 300,40 276,38 L258,64 Z" fill={mat.shade} />
        </g>
      )}
      {c.headgear === 'durag' && (
        <g fill={mat.base}>
          <path d="M122,142 C122,82 156,64 200,64 C244,64 278,82 278,142 Q238,118 200,118 Q162,118 122,142 Z" />
          <path d="M200,64 L200,118" fill="none" stroke={mat.shade} strokeWidth={sw * 0.8} />
          <path d="M268,140 C286,174 294,218 284,264 L268,254 C272,216 266,178 256,148 Z" fill={mat.shade} />
        </g>
      )}
      {c.headgear === 'bandana_topo' && (
        <g fill={mat.base}>
          <path d="M122,134 Q200,98 278,134 L274,114 Q200,82 126,114 Z" />
          <path d="M188,96 L176,74 L200,88 L224,74 L212,96 Z" fill={mat.highlight} />
        </g>
      )}
      {c.headgear === 'kasa_conico' && (
        <g>
          <path d="M74,124 L200,38 L326,124 Q200,144 74,124 Z" fill={mat.base} />
          <path d="M112,126 Q200,104 288,126" fill="none" stroke={mat.shade} strokeWidth={sw * 0.9} />
          <path d="M144,132 L176,246 Q200,264 224,246 L256,132" fill="none" stroke={mat.ink} strokeWidth={sw * 0.72} />
        </g>
      )}
      {c.headgear === 'faixa_penas' && (
        <g>
          <path d="M124,130 Q200,106 276,130 L274,114 Q200,92 126,114 Z" fill={mat.base} />
          <path d="M140,122 L154,112 L168,120 L184,108 L200,118 L216,108 L232,120 L246,112 L260,122" fill="none" stroke={mat.highlight} strokeWidth={sw * 0.8} />
          <path d="M256,112 C276,82 292,58 298,40 C278,50 264,76 248,108 Z" fill={mat.highlight} />
          <path d="M264,116 C288,94 306,78 314,62 C292,68 276,86 258,112 Z" fill={mat.shade} />
        </g>
      )}
      {c.headgear === 'cartola_steampunk' && (
        <g>
          <path d="M112,118 Q200,104 288,118 Q200,132 112,118 Z" fill={mat.deep} />
          <path d="M142,114 L152,24 Q200,14 248,24 L258,114 Q200,104 142,114 Z" fill={mat.base} />
          <path d="M144,96 Q200,88 256,96 L258,110 Q200,102 142,110 Z" fill="#a8763e" />
          <circle cx="176" cy="94" r="14" fill="#d97706" stroke="#451a03" strokeWidth="2" />
          <circle cx="176" cy="94" r="9" fill="#38bdf8" fillOpacity="0.65" />
          <circle cx="222" cy="94" r="14" fill="#d97706" stroke="#451a03" strokeWidth="2" />
          <circle cx="222" cy="94" r="9" fill="#38bdf8" fillOpacity="0.65" />
        </g>
      )}
      {c.headgear === 'bone_virado' && (
        <g fill={mat.base}>
          <path d="M124,132 C122,74 156,56 200,56 C244,56 278,74 276,132 Q200,114 124,132 Z" />
          <path d="M268,106 C298,108 320,118 322,130 C302,134 282,130 266,124 Z" fill={mat.shade} />
          <rect x="184" y="106" width="32" height="10" rx="5" fill={mat.highlight} />
        </g>
      )}
    </g>
  );
}

/** Atmospheric foreground effects fitting both 320×640 full-body and 256×256 bust frames */
export function renderEffect(ctx: AccRenderCtx) {
  const { c, uid } = ctx;
  const bx = 64;
  const by = 12;
  const bw = 192;
  const bh = 192;
  const sx = bw / 400;
  const sy = bh / 400;

  if (c.effect === 'vinheta') {
    return <rect x={bx} y={by} width={bw} height={bh} fill={`url(#vig_${uid})`} opacity="0.88" pointerEvents="none" />;
  }

  let inner: React.ReactNode = null;
  switch (c.effect) {
    case 'poeira_luz':
      inner = (
        <g fill="#fef3c7">
          {[
            [52, 92, 2.2], [92, 168, 1.4], [64, 272, 2.8], [326, 84, 2.5],
            [348, 198, 1.6], [308, 286, 2.1], [132, 48, 1.8], [268, 62, 1.4],
            [116, 336, 1.5], [278, 354, 2.4], [362, 128, 1.2], [44, 196, 1.5],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} opacity={0.35 + (i % 4) * 0.16} />
          ))}
        </g>
      );
      break;
    case 'luz_lateral':
      inner = (
        <g opacity="0.22">
          <polygon points="0,0 160,0 320,400 100,400" fill={c.rimLightColor || '#fde68a'} filter={`url(#softBlur_${uid})`} />
        </g>
      );
      break;
    case 'brilhos':
      inner = (
        <g fill="#fef3c7">
          {[[62, 74, 9], [336, 86, 10], [72, 282, 7], [344, 256, 8], [130, 52, 5], [278, 46, 6]].map(([x, y, s], i) => (
            <path
              key={i}
              d={`M${x},${y - s} Q${x},${y} ${x + s},${y} Q${x},${y} ${x},${y + s} Q${x},${y} ${x - s},${y} Q${x},${y} ${x},${y - s} Z`}
              opacity={0.78}
            />
          ))}
        </g>
      );
      break;
    case 'brasas':
      inner = (
        <g>
          {[[52, 340, 2.8], [86, 260, 2.1], [322, 354, 3.1], [352, 240, 2.3], [70, 148, 1.8], [334, 128, 2], [114, 372, 2.4], [286, 294, 1.8]].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill={i % 2 === 0 ? '#fb923c' : '#fde047'} opacity={0.78} />
          ))}
        </g>
      );
      break;
    case 'petalas':
      inner = (
        <g fill="#fda4af" opacity="0.72">
          {[[56, 84, -28], [334, 96, 36], [84, 212, 24], [322, 232, -32], [58, 326, 42], [352, 336, -18], [156, 48, 14]].map(([x, y, rot], i) => (
            <ellipse key={i} cx={x} cy={y} rx="7" ry="3.5" transform={`rotate(${rot} ${x} ${y})`} />
          ))}
        </g>
      );
      break;
    case 'folhas':
      inner = (
        <g fill="#4ade80" opacity="0.65">
          {[[58, 92, -32], [338, 108, 28], [76, 248, 44], [326, 272, -38], [122, 56, 16]].map(([x, y, rot], i) => (
            <path key={i} d="M-8,0 Q0,-6 8,0 Q0,6 -8,0 Z" transform={`translate(${x},${y}) rotate(${rot})`} />
          ))}
        </g>
      );
      break;
    case 'neve':
      inner = (
        <g fill="#ffffff" opacity="0.7">
          {[[44, 62, 2.6], [116, 44, 1.8], [288, 52, 2.4], [346, 112, 2.8], [62, 188, 2.1], [356, 224, 1.9], [88, 308, 2.7], [312, 332, 2.3], [42, 344, 1.6]].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} />
          ))}
        </g>
      );
      break;
    case 'chuva':
      inner = (
        <g stroke="#bae6fd" strokeOpacity="0.32" strokeWidth="1.2" strokeLinecap="round">
          {[[44, 20], [92, 60], [150, 12], [248, 28], [316, 16], [362, 74], [38, 180], [84, 240], [332, 194], [372, 278], [58, 312], [298, 316]].map(([x, y], i) => (
            <line key={i} x1={x} y1={y} x2={x - 10} y2={y + 38} />
          ))}
        </g>
      );
      break;
    case 'raios_energia':
      inner = (
        <g stroke={c.rimLightColor || '#7dd3fc'} fill="none" strokeWidth="1.8" opacity="0.72" strokeLinecap="round">
          <path d="M54,116 L72,148 L58,158 L82,202" />
          <path d="M348,136 L328,166 L342,178 L318,224" />
        </g>
      );
      break;
    case 'bolhas':
      inner = (
        <g fill="#ffffff" fillOpacity="0.1" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.2">
          <circle cx="66" cy="114" r="14" />
          <circle cx="336" cy="148" r="18" />
          <circle cx="82" cy="276" r="10" />
          <circle cx="318" cy="288" r="12" />
        </g>
      );
      break;
    case 'coracoes':
      inner = (
        <g fill="#fb7185" opacity="0.7">
          {[[64, 98, 0.85], [334, 114, 0.9], [74, 268, 0.7], [326, 260, 0.75]].map(([x, y, sc], i) => (
            <path key={i} d="M0,7 C-10,0 -8,-10 0,-3 C8,-10 10,0 0,7 Z" transform={`translate(${x},${y}) scale(${sc})`} />
          ))}
        </g>
      );
      break;
    default:
      return null;
  }

  return (
    <g transform={`translate(${bx},${by}) scale(${sx},${sy})`} pointerEvents="none">
      {inner}
    </g>
  );
}

/** Portrait frames, speech bubbles, and nameplates aligned to unified viewBox bounds */
export function renderFrameAndText(ctx: AccRenderCtx) {
  const { c, name } = ctx;
  const bx = 64;
  const by = 12;
  const bw = 192;
  const bh = 192;
  const cx = bx + bw / 2; // 160
  const cy = by + bh / 2; // 108

  return (
    <g pointerEvents="none">
      {c.speechBubble && c.speechBubble.trim() && (
        <g transform={`translate(${bx + bw * 0.68},${by + 22})`}>
          <rect x="-38" y="-12" width="76" height="19" rx="8" fill="#f8fafc" stroke="#1e293b" strokeWidth="1" />
          <polygon points="-12,7 -18,14 -4,7" fill="#f8fafc" stroke="#1e293b" strokeWidth="0.9" />
          <text x="0" y="0" textAnchor="middle" fill="#0f172a" fontSize="6.5" fontWeight="600" fontFamily="sans-serif">
            {c.speechBubble.slice(0, 22)}
          </text>
        </g>
      )}

      {c.nameplate && name && name.trim() && (
        <g transform={`translate(${cx},${by + bh - 16})`}>
          <rect x="-56" y="-9" width="112" height="17" rx="4" fill="#0b0f17" fillOpacity="0.82" stroke="#d4ad55" strokeWidth="0.85" />
          <text x="0" y="2" textAnchor="middle" fill="#f8fafc" fontSize="7.2" fontWeight="600" letterSpacing="0.5" fontFamily="Georgia, serif">
            {name.slice(0, 24)}
          </text>
        </g>
      )}

      {c.frame === 'fina' && (
        <rect x={bx + 5} y={by + 5} width={bw - 10} height={bh - 10} rx="6" fill="none" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1" />
      )}
      {c.frame === 'retrato_ouro' && (
        <g fill="none">
          <rect x={bx + 5} y={by + 5} width={bw - 10} height={bh - 10} rx="4" stroke="#d4ad55" strokeWidth="1.4" opacity="0.78" />
          <rect x={bx + 8} y={by + 8} width={bw - 16} height={bh - 16} rx="2" stroke="#d4ad55" strokeWidth="0.6" opacity="0.45" />
          {[
            [bx + 8, by + 8],
            [bx + bw - 8, by + 8],
            [bx + 8, by + bh - 8],
            [bx + bw - 8, by + bh - 8],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2" fill="#d4ad55" opacity="0.85" />
          ))}
        </g>
      )}
      {c.frame === 'carta' && (
        <g fill="none" stroke="#d4ad55">
          <rect x={bx + 6} y={by + 6} width={bw - 12} height={bh - 12} rx="9" strokeWidth="1.5" opacity="0.8" />
          <rect x={bx + 10} y={by + 10} width={bw - 20} height={bh - 20} rx="6" strokeWidth="0.7" strokeDasharray="3 2.5" opacity="0.55" />
          <polygon points={`${cx},${by + 3} ${cx + 4.5},${by + 7.5} ${cx},${by + 12} ${cx - 4.5},${by + 7.5}`} fill="#d4ad55" stroke="none" />
        </g>
      )}
      {c.frame === 'cantos' && (
        <g stroke="#d4ad55" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.85">
          <path d={`M${bx + 8},${by + 26} L${bx + 8},${by + 8} L${bx + 26},${by + 8}`} />
          <path d={`M${bx + bw - 26},${by + 8} L${bx + bw - 8},${by + 8} L${bx + bw - 8},${by + 26}`} />
          <path d={`M${bx + 8},${by + bh - 26} L${bx + 8},${by + bh - 8} L${bx + 26},${by + bh - 8}`} />
          <path d={`M${bx + bw - 26},${by + bh - 8} L${bx + bw - 8},${by + bh - 8} L${bx + bw - 8},${by + bh - 26}`} />
        </g>
      )}
      {c.frame === 'moldura_rpg' && (
        <g fill="none">
          <circle cx={cx} cy={cy} r="82" stroke="#1e2432" strokeWidth="8.5" />
          <circle cx={cx} cy={cy} r="83.5" stroke="#d4ad55" strokeWidth="1.6" />
          <circle cx={cx} cy={cy} r="77.5" stroke="#d4ad55" strokeWidth="0.9" opacity="0.8" />
        </g>
      )}
      {c.frame === 'circular' && (
        <g fill="none">
          <circle cx={cx} cy={cy} r="81" stroke="#d4ad55" strokeWidth="1.8" opacity="0.85" />
          <circle cx={cx} cy={cy} r="77.5" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="0.7" />
        </g>
      )}
      {c.frame === 'cinema' && (
        <g fill="#050608">
          <rect x={bx} y={by} width={bw} height={15} />
          <rect x={bx} y={by + bh - 15} width={bw} height={15} />
        </g>
      )}
      {c.frame === 'hq' && (
        <g fill="none">
          <rect x={bx + 4} y={by + 4} width={bw - 8} height={bh - 8} stroke="#09090b" strokeWidth="4.5" />
          <rect x={bx + 7} y={by + 7} width={bw - 14} height={bh - 14} stroke="#f8fafc" strokeWidth="0.9" opacity="0.7" />
        </g>
      )}
      {c.frame === 'polaroid' && (
        <g>
          <path
            d={`M${bx},${by} H${bx + bw} V${by + bh} H${bx} Z M${bx + 8},${by + 8} V${by + bh - 30} H${bx + bw - 8} V${by + 8} Z`}
            fill="#f2efe9"
            fillRule="evenodd"
          />
          {name && (
            <text x={cx} y={by + bh - 12} textAnchor="middle" fill="#1e293b" fontSize="8" fontWeight="600" fontFamily="Georgia, serif">
              {name.slice(0, 26)}
            </text>
          )}
        </g>
      )}
    </g>
  );
}
