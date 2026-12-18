import type { QuimeAvatarConfig } from '../../../../core/types/vault';
import { DEFAULT_QUIME_AVATAR } from '../../quime/QuimeAvatarSvg';

export { DEFAULT_QUIME_AVATAR };

const PIXEL_OUTLINE = '#141524';

export function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawHeadHair(
  ctx: CanvasRenderingContext2D,
  avatar: QuimeAvatarConfig,
  ox: number,
  oy: number,
  p: number,
  dirX: number,
  dirY: number
): void {
  const hair = avatar.hairColor;
  const hairLight = shadeHex(hair, 24);
  const hairDark = shadeHex(hair, -22);
  const accent = avatar.accentColor;
  const accentLight = shadeHex(accent, 24);

  if (avatar.hairStyle === 'cap') {
    pxRect(ctx, ox + 2 * p, oy + 0 * p, 8 * p, 2 * p, accent);
    pxRect(ctx, ox + 1 * p, oy + 1 * p, 10 * p, 2 * p, accent);
    pxRect(ctx, ox + 3 * p, oy + 1 * p, 5 * p, 1 * p, accentLight);
    if (dirX > 0) {
      pxRect(ctx, ox + 6 * p, oy + 3 * p, 6 * p, 1 * p, PIXEL_OUTLINE);
      pxRect(ctx, ox + 2 * p, oy + 3 * p, 3 * p, 1 * p, hair);
    } else if (dirX < 0) {
      pxRect(ctx, ox + 0 * p, oy + 3 * p, 6 * p, 1 * p, PIXEL_OUTLINE);
      pxRect(ctx, ox + 7 * p, oy + 3 * p, 3 * p, 1 * p, hair);
    } else if (dirY < 0) {
      pxRect(ctx, ox + 2 * p, oy + 0 * p, 8 * p, 1 * p, PIXEL_OUTLINE);
      pxRect(ctx, ox + 2 * p, oy + 3 * p, 8 * p, 1 * p, accent);
    } else {
      pxRect(ctx, ox + 2 * p, oy + 3 * p, 8 * p, 1 * p, PIXEL_OUTLINE);
    }
    return;
  }

  // Base crown hair
  pxRect(ctx, ox + 2 * p, oy + 1 * p, 8 * p, 2 * p, hair);
  pxRect(ctx, ox + 3 * p, oy + 1 * p, 4 * p, 1 * p, hairLight);

  if (avatar.hairStyle === 'spiky') {
    pxRect(ctx, ox + 2 * p, oy + 0 * p, 2 * p, 2 * p, hair);
    pxRect(ctx, ox + 5 * p, oy - 1 * p, 2 * p, 3 * p, hair);
    pxRect(ctx, ox + 8 * p, oy + 0 * p, 2 * p, 2 * p, hair);
    pxRect(ctx, ox + 5 * p, oy - 1 * p, 1 * p, 1 * p, hairLight);
    if (dirX !== 0) {
      const backX = dirX > 0 ? 1 : 10;
      pxRect(ctx, ox + backX * p, oy + 3 * p, 1 * p, 4 * p, hairDark);
    }
  } else if (avatar.hairStyle === 'bob') {
    pxRect(ctx, ox + 1 * p, oy + 2 * p, 2 * p, 5 * p, hair);
    pxRect(ctx, ox + 9 * p, oy + 2 * p, 2 * p, 5 * p, hair);
    pxRect(ctx, ox + 1 * p, oy + 6 * p, 2 * p, 1 * p, hairDark);
    pxRect(ctx, ox + 9 * p, oy + 6 * p, 2 * p, 1 * p, hairDark);
  } else if (avatar.hairStyle === 'long') {
    pxRect(ctx, ox + 1 * p, oy + 2 * p, 2 * p, 8 * p, hair);
    pxRect(ctx, ox + 9 * p, oy + 2 * p, 2 * p, 8 * p, hair);
    pxRect(ctx, ox + 1 * p, oy + 8 * p, 2 * p, 2 * p, hairDark);
    pxRect(ctx, ox + 9 * p, oy + 8 * p, 2 * p, 2 * p, hairDark);
  } else if (avatar.hairStyle === 'ponytail') {
    const tailX = dirX < 0 ? 10 : 0;
    pxRect(ctx, ox + (dirX < 0 ? 9 : 2) * p, oy + 3 * p, 1 * p, 2 * p, accent);
    pxRect(ctx, ox + tailX * p, oy + 3 * p, 2 * p, 6 * p, hair);
    pxRect(ctx, ox + tailX * p, oy + 7 * p, 2 * p, 2 * p, hairDark);
  }
}

/**
 * Renders the 24x24 pixel-art head of the player's Quimê avatar (used as Snake head).
 */
export function drawQuimePixelHead(
  ctx: CanvasRenderingContext2D,
  avatar: QuimeAvatarConfig,
  cx: number,
  cy: number,
  pixelSize = 2,
  dirX = 1,
  dirY = 0
): void {
  const p = pixelSize;
  const ox = Math.round(cx - 6 * p);
  const oy = Math.round(cy - 6 * p);
  const skin = avatar.skinTone;
  const skinDark = shadeHex(skin, -24);
  const skinLight = shadeHex(skin, 20);

  // Outer pixel silhouette
  pxRect(ctx, ox + 1 * p, oy + 1 * p, 10 * p, 10 * p, PIXEL_OUTLINE);
  // Inner face
  pxRect(ctx, ox + 2 * p, oy + 2 * p, 8 * p, 8 * p, skin);
  // Chin / bottom shadow + subtle cheek highlight
  pxRect(ctx, ox + 2 * p, oy + 9 * p, 8 * p, 1 * p, skinDark);
  pxRect(ctx, ox + 3 * p, oy + 4 * p, 1 * p, 1 * p, skinLight);

  // Hair & Cap
  drawHeadHair(ctx, avatar, ox, oy, p, dirX, dirY);

  // Dark pixel eyes facing current movement direction
  if (dirX > 0) {
    pxRect(ctx, ox + 6 * p, oy + 5 * p, 1 * p, 2 * p, PIXEL_OUTLINE);
    pxRect(ctx, ox + 9 * p, oy + 5 * p, 1 * p, 2 * p, PIXEL_OUTLINE);
  } else if (dirX < 0) {
    pxRect(ctx, ox + 2 * p, oy + 5 * p, 1 * p, 2 * p, PIXEL_OUTLINE);
    pxRect(ctx, ox + 5 * p, oy + 5 * p, 1 * p, 2 * p, PIXEL_OUTLINE);
  } else if (dirY < 0) {
    pxRect(ctx, ox + 4 * p, oy + 3 * p, 1 * p, 2 * p, PIXEL_OUTLINE);
    pxRect(ctx, ox + 7 * p, oy + 3 * p, 1 * p, 2 * p, PIXEL_OUTLINE);
  } else {
    pxRect(ctx, ox + 4 * p, oy + 6 * p, 1 * p, 2 * p, PIXEL_OUTLINE);
    pxRect(ctx, ox + 7 * p, oy + 6 * p, 1 * p, 2 * p, PIXEL_OUTLINE);
  }
}

/**
 * Renders the player's Quimê avatar mounted on Jurassir's back in Dino Run.
 */
export function drawQuimePixelRider(
  ctx: CanvasRenderingContext2D,
  avatar: QuimeAvatarConfig,
  originX: number,
  originY: number,
  pixelSize: number,
  strideFrame: 0 | 1,
  isDucking: boolean
): void {
  const p = pixelSize;
  const ox = Math.round(originX);
  const oy = Math.round(originY);
  const skin = avatar.skinTone;
  const skinDark = shadeHex(skin, -22);
  const shirt = avatar.shirtColor;
  const shirtDark = shadeHex(shirt, -24);
  const pants = avatar.pantsColor;
  const hair = avatar.hairColor;
  const hairLight = shadeHex(hair, 22);
  const accent = avatar.accentColor;

  // Seated legs straddling the saddle
  const legX = isDucking ? 2 : 3;
  const legY = isDucking ? 7 : 9;
  pxRect(ctx, ox + legX * p, oy + legY * p, 4 * p, 2 * p, pants);
  pxRect(ctx, ox + (legX + 1) * p, oy + (legY + 2) * p, 2 * p, 1 * p, PIXEL_OUTLINE);

  // Flowing accent scarf / cape pixel fluttering behind
  const scarfFlutter = strideFrame === 1 ? -1 : 0;
  pxRect(ctx, ox + 0 * p, oy + (5 + scarfFlutter) * p, 2 * p, 1 * p, accent);
  pxRect(ctx, ox - 1 * p, oy + (6 + scarfFlutter) * p, 2 * p, 1 * p, shadeHex(accent, -20));

  // Torso (leaned forward slightly when ducking)
  const torsoX = isDucking ? 3 : 2;
  const torsoY = isDucking ? 5 : 5;
  pxRect(ctx, ox + torsoX * p, oy + torsoY * p, 5 * p, 4 * p, PIXEL_OUTLINE);
  pxRect(ctx, ox + (torsoX + 1) * p, oy + (torsoY + 1) * p, 3 * p, 3 * p, shirt);
  pxRect(ctx, ox + (torsoX + 1) * p, oy + (torsoY + 3) * p, 3 * p, 1 * p, shirtDark);
  // Arm holding onto Jurassir
  pxRect(ctx, ox + (torsoX + 4) * p, oy + (torsoY + 1) * p, 2 * p, 1 * p, shirt);
  pxRect(ctx, ox + (torsoX + 5) * p, oy + (torsoY + 2) * p, 1 * p, 1 * p, skin);

  // Head
  const hx = isDucking ? ox + 4 * p : ox + 2 * p;
  const hy = isDucking ? oy + 1 * p : oy + 0 * p;
  pxRect(ctx, hx, hy, 6 * p, 5 * p, PIXEL_OUTLINE);
  pxRect(ctx, hx + 1 * p, hy + 1 * p, 4 * p, 4 * p, skin);
  pxRect(ctx, hx + 1 * p, hy + 4 * p, 4 * p, 1 * p, skinDark);
  // Eye facing right
  pxRect(ctx, hx + 4 * p, hy + 2 * p, 1 * p, 2 * p, PIXEL_OUTLINE);

  // Hair / Cap
  if (avatar.hairStyle === 'cap') {
    pxRect(ctx, hx, hy - 1 * p, 6 * p, 2 * p, accent);
    pxRect(ctx, hx + 1 * p, hy, 3 * p, 1 * p, shadeHex(accent, 24));
    pxRect(ctx, hx + 4 * p, hy + 1 * p, 3 * p, 1 * p, PIXEL_OUTLINE);
  } else {
    pxRect(ctx, hx, hy - 1 * p, 6 * p, 2 * p, hair);
    pxRect(ctx, hx + 1 * p, hy - 1 * p, 3 * p, 1 * p, hairLight);
    if (avatar.hairStyle === 'spiky') {
      pxRect(ctx, hx + 1 * p, hy - 2 * p, 1 * p, 1 * p, hair);
      pxRect(ctx, hx + 3 * p, hy - 2 * p, 2 * p, 1 * p, hair);
    } else if (avatar.hairStyle === 'long' || avatar.hairStyle === 'bob') {
      pxRect(ctx, hx, hy + 1 * p, 1 * p, avatar.hairStyle === 'long' ? 5 * p : 3 * p, hair);
    } else if (avatar.hairStyle === 'ponytail') {
      pxRect(ctx, hx - 2 * p, hy + 1 * p + scarfFlutter * p, 2 * p, 3 * p, hair);
      pxRect(ctx, hx - 1 * p, hy + 1 * p, 1 * p, 1 * p, accent);
    }
  }
}

/**
 * Renders a full-body crisp pixel-art Quimê character for FireWaterGame
 * centered at (0, 0) (feet on y = 0), with elemental pixel aura.
 */
export function drawQuimePixelTempleHero(
  ctx: CanvasRenderingContext2D,
  avatar: QuimeAvatarConfig,
  facing: 1 | -1,
  walkPhase: number,
  isMoving: boolean,
  isAirborne: boolean,
  elementKind: 'fire' | 'water',
  time: number
): void {
  const p = 2; // 14x20 grid -> 28x40 px
  const step = isMoving && !isAirborne ? (Math.sin(walkPhase) >= 0 ? 1 : -1) : 0;
  const bob = isMoving && !isAirborne && Math.abs(Math.sin(walkPhase)) > 0.7 ? -1 : 0;

  const skin = avatar.skinTone;
  const skinDark = shadeHex(skin, -22);
  const shirt = avatar.shirtColor;
  const shirtDark = shadeHex(shirt, -24);
  const pants = avatar.pantsColor;
  const pantsDark = shadeHex(pants, -20);
  const hair = avatar.hairColor;
  const hairLight = shadeHex(hair, 22);
  const accent = avatar.accentColor;

  // Elemental Pixel Aura behind hero (stepped pixel embers or water droplets)
  if (elementKind === 'fire') {
    const flick = Math.floor(time * 12) % 3;
    const auraPixels: Array<[number, number, number, string]> = [
      [-12, -26 - flick * 2, 2, '#FB923C'],
      [10, -30 - ((flick + 1) % 3) * 2, 2, '#FDE047'],
      [-14, -14 + flick, 2, '#EF4444'],
      [12, -18 - flick, 2, '#FB923C'],
      [-6, -42 - flick * 2, 2, '#FDE047'],
      [4, -44 - ((flick + 2) % 3) * 2, 2, '#F97316'],
    ];
    pxRect(ctx, -11, -34, 22, 26, 'rgba(249, 115, 22, 0.16)');
    pxRect(ctx, -9, -38, 18, 32, 'rgba(253, 224, 71, 0.1)');
    for (const [ax, ay, sz, col] of auraPixels) {
      pxRect(ctx, ax, ay, sz, sz, col);
    }
  } else {
    const wave = Math.floor(time * 8) % 4;
    const dropPixels: Array<[number, number, number, string]> = [
      [-13, -24 + (wave % 2) * 2, 2, '#38BDF8'],
      [11, -28 - (wave % 2) * 2, 2, '#BAE6FD'],
      [-12, -10 - (wave % 3), 2, '#0EA5E9'],
      [11, -12 + (wave % 3), 2, '#E0F2FE'],
      [-4, -42 - (wave % 2) * 2, 2, '#7DD3FC'],
      [6, -40 + (wave % 2) * 2, 2, '#38BDF8'],
    ];
    pxRect(ctx, -11, -34, 22, 26, 'rgba(56, 189, 248, 0.16)');
    pxRect(ctx, -9, -38, 18, 32, 'rgba(186, 230, 253, 0.12)');
    for (const [ax, ay, sz, col] of dropPixels) {
      pxRect(ctx, ax, ay, sz, sz, col);
    }
  }

  // Pixel ground contact shadow
  pxRect(ctx, -10, -2, 20, 2, 'rgba(0, 0, 0, 0.45)');

  // Legs & boots
  const leftLegOff = isAirborne ? -2 : step * 2;
  const rightLegOff = isAirborne ? 2 : -step * 2;
  pxRect(ctx, -6 + leftLegOff, -12, 5, 10, pants);
  pxRect(ctx, 1 + rightLegOff, -12, 5, 10, pantsDark);
  pxRect(ctx, -6 + leftLegOff, -4, 5, 4, elementKind === 'fire' ? '#EA580C' : '#0284C7');
  pxRect(ctx, 1 + rightLegOff, -4, 5, 4, PIXEL_OUTLINE);

  // Torso + accent stripe
  const by = bob * p;
  pxRect(ctx, -8, -26 + by, 16, 15, PIXEL_OUTLINE);
  pxRect(ctx, -6, -24 + by, 12, 11, shirt);
  pxRect(ctx, -6, -16 + by, 12, 3, shirtDark);
  pxRect(ctx, facing > 0 ? 0 : -4, -24 + by, 4, 8, accent);

  // Arms
  const armOff = isAirborne ? -3 : -step * 2;
  pxRect(ctx, -10, -24 + by + armOff, 3, 7, shirt);
  pxRect(ctx, -10, -17 + by + armOff, 3, 3, skin);
  pxRect(ctx, 7, -24 + by - armOff, 3, 7, shirtDark);
  pxRect(ctx, 7, -17 + by - armOff, 3, 3, skinDark);

  // Head
  const hx = -10;
  const hy = -40 + by;
  pxRect(ctx, hx, hy, 20, 16, PIXEL_OUTLINE);
  pxRect(ctx, hx + 2, hy + 2, 16, 12, skin);
  pxRect(ctx, hx + 2, hy + 12, 16, 2, skinDark);

  // Eyes facing hero.facing
  const eyeShift = facing > 0 ? 2 : -2;
  pxRect(ctx, -4 + eyeShift, hy + 6, 3, 4, '#FFFFFF');
  pxRect(ctx, -3 + eyeShift + (facing > 0 ? 1 : 0), hy + 6, 2, 4, PIXEL_OUTLINE);
  pxRect(ctx, 3 + eyeShift, hy + 6, 3, 4, '#FFFFFF');
  pxRect(ctx, 4 + eyeShift + (facing > 0 ? 1 : 0), hy + 6, 2, 4, PIXEL_OUTLINE);

  // Hair / Cap
  if (avatar.hairStyle === 'cap') {
    pxRect(ctx, hx, hy - 4, 20, 6, accent);
    pxRect(ctx, hx + 2, hy - 2, 14, 2, shadeHex(accent, 24));
    pxRect(ctx, facing > 0 ? 0 : -12, hy + 2, 12, 2, PIXEL_OUTLINE);
  } else {
    pxRect(ctx, hx, hy - 3, 20, 6, hair);
    pxRect(ctx, hx + 3, hy - 3, 10, 2, hairLight);
    if (avatar.hairStyle === 'spiky') {
      pxRect(ctx, hx + 2, hy - 6, 4, 4, hair);
      pxRect(ctx, hx + 8, hy - 8, 4, 6, hair);
      pxRect(ctx, hx + 14, hy - 6, 4, 4, hair);
    } else if (avatar.hairStyle === 'bob') {
      pxRect(ctx, hx, hy + 2, 3, 9, hair);
      pxRect(ctx, hx + 17, hy + 2, 3, 9, hair);
    } else if (avatar.hairStyle === 'long') {
      pxRect(ctx, hx, hy + 2, 3, 16, hair);
      pxRect(ctx, hx + 17, hy + 2, 3, 16, hair);
    } else if (avatar.hairStyle === 'ponytail') {
      const tailX = facing > 0 ? hx - 4 : hx + 20;
      pxRect(ctx, facing > 0 ? hx : hx + 18, hy + 3, 2, 3, accent);
      pxRect(ctx, tailX, hy + 3, 4, 11, hair);
    }
  }
}
