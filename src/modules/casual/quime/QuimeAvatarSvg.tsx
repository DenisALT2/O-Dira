import type { QuimeAvatarConfig } from '../../../core/types/vault';

export const DEFAULT_QUIME_AVATAR: QuimeAvatarConfig = {
  trainerName: 'Viajante',
  skinTone: '#F4C29F',
  hairStyle: 'spiky',
  hairColor: '#1E293B',
  shirtColor: '#EC4899',
  pantsColor: '#1E3A8A',
  accentColor: '#FACC15',
};

interface QuimeAvatarSvgProps {
  avatar: Pick<
    QuimeAvatarConfig,
    'skinTone' | 'hairStyle' | 'hairColor' | 'shirtColor' | 'pantsColor' | 'accentColor'
  >;
  facing?: 'up' | 'down' | 'left' | 'right';
  walkStep?: 0 | 1;
  size?: number;
  className?: string;
}

/**
 * Crisp 16x16 pixel-art SVG sprite for the player and Quimê NPCs.
 */
export function QuimeAvatarSvg({
  avatar,
  facing = 'down',
  walkStep = 0,
  size = 32,
  className = '',
}: QuimeAvatarSvgProps) {
  const legOffset = walkStep === 1 ? 1 : 0;
  const isUp = facing === 'up';
  const isLeft = facing === 'left';
  const isRight = facing === 'right';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <rect x="4" y="14" width="8" height="2" fill="rgba(0,0,0,0.38)" />

      {/* Legs / Shoes */}
      <rect x="5" y={12 - legOffset} width="2" height="3" fill={avatar.pantsColor} />
      <rect x="9" y={12 + (legOffset ? 0 : 0)} width="2" height="3" fill={avatar.pantsColor} />
      <rect x="5" y="14" width="2" height="1" fill="#0F172A" />
      <rect x="9" y="14" width="2" height="1" fill="#0F172A" />

      {/* Torso / Shirt */}
      <rect x="4" y="8" width="8" height="4" fill={avatar.shirtColor} />
      <rect x="6" y="8" width="4" height="1" fill={avatar.accentColor} />

      {/* Arms */}
      <rect x="3" y={8 + legOffset} width="1" height="3" fill={avatar.skinTone} />
      <rect x="12" y={9 - legOffset} width="1" height="3" fill={avatar.skinTone} />

      {/* Head */}
      <rect x="4" y="3" width="8" height="5" fill={avatar.skinTone} />

      {/* Eyes (hidden when facing up) */}
      {!isUp && (
        <>
          {isLeft ? (
            <>
              <rect x="5" y="5" width="1" height="2" fill="#0F172A" />
              <rect x="7" y="5" width="1" height="2" fill="#0F172A" />
            </>
          ) : isRight ? (
            <>
              <rect x="8" y="5" width="1" height="2" fill="#0F172A" />
              <rect x="10" y="5" width="1" height="2" fill="#0F172A" />
            </>
          ) : (
            <>
              <rect x="5" y="5" width="1" height="2" fill="#0F172A" />
              <rect x="10" y="5" width="1" height="2" fill="#0F172A" />
            </>
          )}
        </>
      )}

      {/* Hair / Cap */}
      {avatar.hairStyle === 'cap' ? (
        <>
          <rect x="4" y="2" width="8" height="2" fill={avatar.accentColor} />
          <rect x="5" y="1" width="6" height="1" fill={avatar.accentColor} />
          {!isUp && (
            <rect
              x={isLeft ? 3 : isRight ? 6 : 4}
              y="3"
              width={isLeft || isRight ? 7 : 8}
              height="1"
              fill={avatar.hairColor}
            />
          )}
        </>
      ) : avatar.hairStyle === 'bob' ? (
        <>
          <rect x="4" y="2" width="8" height="2" fill={avatar.hairColor} />
          <rect x="3" y="3" width="1" height="4" fill={avatar.hairColor} />
          <rect x="12" y="3" width="1" height="4" fill={avatar.hairColor} />
          {isUp && <rect x="4" y="3" width="8" height="4" fill={avatar.hairColor} />}
        </>
      ) : avatar.hairStyle === 'long' ? (
        <>
          <rect x="4" y="2" width="8" height="2" fill={avatar.hairColor} />
          <rect x="3" y="3" width="1" height="6" fill={avatar.hairColor} />
          <rect x="12" y="3" width="1" height="6" fill={avatar.hairColor} />
          {isUp && <rect x="4" y="3" width="8" height="6" fill={avatar.hairColor} />}
        </>
      ) : avatar.hairStyle === 'ponytail' ? (
        <>
          <rect x="4" y="2" width="8" height="2" fill={avatar.hairColor} />
          <rect x="7" y="1" width="2" height="1" fill={avatar.accentColor} />
          {isUp ? (
            <rect x="4" y="3" width="8" height="5" fill={avatar.hairColor} />
          ) : (
            <rect x="12" y="4" width="2" height="4" fill={avatar.hairColor} />
          )}
        </>
      ) : (
        /* spiky */
        <>
          <rect x="4" y="2" width="8" height="2" fill={avatar.hairColor} />
          <rect x="5" y="1" width="2" height="1" fill={avatar.hairColor} />
          <rect x="9" y="1" width="2" height="1" fill={avatar.hairColor} />
          {isUp && <rect x="4" y="3" width="8" height="4" fill={avatar.hairColor} />}
        </>
      )}
    </svg>
  );
}
