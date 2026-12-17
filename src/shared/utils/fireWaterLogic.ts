// Pure physics & 5-level temple engine for O Jogo do Fogo e da Água (Fireboy & Watergirl)

export type HazardKind = 'lava' | 'water' | 'acid';
export type HeroKind = 'fire' | 'water';

export interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HazardZone extends RectBox {
  kind: HazardKind;
}

export interface GemItem {
  id: string;
  x: number;
  y: number;
  kind: HeroKind;
  collected: boolean;
}

export interface PressurePlate {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  targetPlatformId: string;
  pressed: boolean;
  timedHoldSec?: number;
  holdTimer?: number;
}

export interface LeverSwitch {
  id: string;
  x: number;
  y: number;
  color: string;
  targetPlatformId: string;
  active: boolean;
  cooldown: number;
}

export interface MovingPlatform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  restX: number;
  restY: number;
  activeX: number;
  activeY: number;
  color: string;
  speed: number;
  autoCycle?: boolean;
}

export interface ElementalPortal {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  targetX: number;
  targetY: number;
  color: string;
  allowedHero?: HeroKind | 'both';
  cooldown: number;
}

export interface PushCrate {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}

export interface SlimeEnemy {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minX: number;
  maxX: number;
  speed: number;
  vx: number;
  kind: HazardKind;
  phase: number;
}

export interface ExitDoor {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: HeroKind;
}

export interface HeroEntity {
  kind: HeroKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  onGround: boolean;
  coyoteTimer: number;
  jumpBuffer: number;
  facing: 1 | -1;
  squashX: number;
  squashY: number;
  inDoor: boolean;
  walkPhase: number;
}

export interface FireWaterLevelDef {
  id: number;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  fireSpawn: [number, number];
  waterSpawn: [number, number];
  walls: RectBox[];
  hazards: HazardZone[];
  gems: Array<{ id: string; x: number; y: number; kind: HeroKind }>;
  plates: Array<Omit<PressurePlate, 'pressed' | 'holdTimer'>>;
  levers: Array<Omit<LeverSwitch, 'active' | 'cooldown'>>;
  platforms: Array<Omit<MovingPlatform, 'x' | 'y'>>;
  portals?: Array<Omit<ElementalPortal, 'cooldown'>>;
  slimes?: Array<Omit<SlimeEnemy, 'vx' | 'phase'>>;
  crates: Array<{ id: string; x: number; y: number; size?: number }>;
  doors: ExitDoor[];
}

export interface FireWaterState {
  levelIndex: number;
  phase: 'playing' | 'victory' | 'gameover';
  deathReason: string | null;
  elapsedSec: number;
  fire: HeroEntity;
  water: HeroEntity;
  walls: RectBox[];
  hazards: HazardZone[];
  gems: GemItem[];
  plates: PressurePlate[];
  levers: LeverSwitch[];
  platforms: MovingPlatform[];
  portals: ElementalPortal[];
  slimes: SlimeEnemy[];
  crates: PushCrate[];
  doors: ExitDoor[];
  events: Array<'jump' | 'land' | 'gem' | 'switch' | 'portal' | 'death' | 'victory'>;
}

export interface DualHeroInput {
  fireLeft: boolean;
  fireRight: boolean;
  fireJump: boolean;
  fireJumpPressed: boolean;
  waterLeft: boolean;
  waterRight: boolean;
  waterJump: boolean;
  waterJumpPressed: boolean;
}

export const FW_WIDTH = 920;
export const FW_HEIGHT = 560;
export const HERO_W = 24;
export const HERO_H = 38;
export const GRAVITY = 1180;
export const MOVE_SPEED = 248;
export const GROUND_ACCEL = 2200;
export const GROUND_DECEL = 2400;
export const AIR_ACCEL = 1550;
export const AIR_DECEL = 950;
export const JUMP_VEL = -565;
export const MAX_JUMP_HEIGHT = (JUMP_VEL * JUMP_VEL) / (2 * GRAVITY); // ~135.2px
export const COYOTE_TIME_SEC = 0.1; // 100ms ledge-grace period
export const JUMP_BUFFER_SEC = 0.12; // 120ms pre-landing jump input buffer

export function calculateFireWaterStars(
  gemsCollected: number,
  totalGems: number,
  elapsedSec: number
): 1 | 2 | 3 {
  const gemRatio = totalGems > 0 ? gemsCollected / totalGems : 1;
  if (gemRatio >= 1 && elapsedSec <= 60) return 3;
  if (gemRatio >= 0.65 || (gemRatio >= 0.5 && elapsedSec <= 55)) return 2;
  return 1;
}

// Helper to construct outer temple borders cleanly
function borderWalls(): RectBox[] {
  return [
    { x: 0, y: 0, w: FW_WIDTH, h: 24 }, // ceiling
    { x: 0, y: FW_HEIGHT - 28, w: FW_WIDTH, h: 28 }, // floor (top y = 532)
    { x: 0, y: 0, w: 24, h: FW_HEIGHT }, // left wall
    { x: FW_WIDTH - 24, y: 0, w: 24, h: FW_HEIGHT }, // right wall
  ];
}

export const FIRE_WATER_LEVELS: FireWaterLevelDef[] = [
  // LEVEL 1: Salão do Despertar (Zig-zag temple with crystal-clear steps & cooperative acid bridge)
  // Floor top = 532 -> Step R y=462 (d=70) -> Tier 2 y=402 (d=60, x=150..740) -> Step L y=342 (d=60, x=24..140)
  // -> Tier 3 y=282 (d=60, x=160..760) -> Step R y=224 (d=58, x=775..896) -> Top Sanctuary y=168 (d=56, x=24..745)
  {
    id: 1,
    name: 'Salão do Despertar',
    subtitle: 'Atravessem as piscinas elementais, subam os degraus e acionem a ponte sobre o ácido juntos',
    width: FW_WIDTH,
    height: FW_HEIGHT,
    fireSpawn: [54, FW_HEIGHT - 28 - HERO_H],
    waterSpawn: [104, FW_HEIGHT - 28 - HERO_H],
    walls: [
      ...borderWalls(),
      // Right step from ground (532 -> 462, delta 70px)
      { x: 760, y: 462, w: 136, h: 20 },
      // Tier 2 main ledge (462 -> 402, delta 60px) — stops at x=165 so left opening is completely clear!
      { x: 165, y: 402, w: 575, h: 20 },
      // Left step from Tier 2 up to Tier 3 (402 -> 342, delta 60px)
      { x: 24, y: 342, w: 126, h: 20 },
      // Tier 3 (342 -> 282, delta 60px) — acid pit in center bridged by cooperative platform
      { x: 170, y: 282, w: 580, h: 20 },
      // Right step from Tier 3 to Top Sanctuary (282 -> 224, delta 58px)
      { x: 775, y: 224, w: 121, h: 20 },
      // Top Sanctuary (224 -> 168, delta 56px)
      { x: 24, y: 168, w: 726, h: 20 },
    ],
    hazards: [
      { x: 240, y: FW_HEIGHT - 36, w: 112, h: 12, kind: 'lava' },
      { x: 460, y: FW_HEIGHT - 36, w: 112, h: 12, kind: 'water' },
      { x: 390, y: 274, w: 128, h: 12, kind: 'acid' },
    ],
    gems: [
      { id: 'l1_g1', x: 296, y: FW_HEIGHT - 70, kind: 'fire' },
      { id: 'l1_g2', x: 516, y: FW_HEIGHT - 70, kind: 'water' },
      { id: 'l1_g3', x: 460, y: 364, kind: 'fire' },
      { id: 'l1_g4', x: 290, y: 364, kind: 'water' },
      { id: 'l1_g5', x: 454, y: 222, kind: 'fire' },
      { id: 'l1_g6', x: 320, y: 130, kind: 'water' },
    ],
    plates: [
      {
        id: 'l1_p1',
        x: 230,
        y: 274,
        w: 48,
        h: 8,
        color: '#F59E0B',
        targetPlatformId: 'l1_plat1',
      },
      {
        id: 'l1_p2',
        x: 615,
        y: 274,
        w: 48,
        h: 8,
        color: '#F59E0B',
        targetPlatformId: 'l1_plat1',
      },
    ],
    levers: [],
    platforms: [
      {
        id: 'l1_plat1',
        w: 142,
        h: 16,
        restX: 383,
        restY: 224,
        activeX: 383,
        activeY: 266,
        color: '#F59E0B',
        speed: 195,
      },
    ],
    crates: [],
    slimes: [
      { id: 'l4_s1', x: 430, y: 206 - 20, w: 26, h: 20, minX: 355, maxX: 540, speed: 74, kind: 'acid' },
    ],
    doors: [
      { x: 76, y: 168 - 54, w: 42, h: 54, kind: 'fire' },
      { x: 144, y: 168 - 54, w: 42, h: 54, kind: 'water' },
    ],
  },

  // LEVEL 2: Elevadores do Templo
  // Ground 532 -> Lever at 680 lifts Right Elevator (restY=474 -> activeY=374) -> Tier 2 y=374 (x=175..730)
  // -> Left Lever at 215 lifts Left Elevator (restY=368 -> activeY=228) -> Top Sanctuary y=228 (x=185..896)
  {
    id: 2,
    name: 'Elevadores do Templo',
    subtitle: 'Alternem alavancas e elevadores sincronizados sobre as piscinas elementais',
    width: FW_WIDTH,
    height: FW_HEIGHT,
    fireSpawn: [54, FW_HEIGHT - 28 - HERO_H],
    waterSpawn: [106, FW_HEIGHT - 28 - HERO_H],
    walls: [
      ...borderWalls(),
      // Tier 2 central-left bridge (y=374, x=175..730) — right shaft x=730..896 & left shaft x=24..175 open!
      { x: 175, y: 374, w: 555, h: 20 },
      // Top Sanctuary (y=228, x=180..896) — left elevator shaft x=24..180 completely open!
      { x: 180, y: 228, w: 716, h: 20 },
    ],
    hazards: [
      { x: 230, y: FW_HEIGHT - 36, w: 120, h: 12, kind: 'lava' },
      { x: 430, y: FW_HEIGHT - 36, w: 120, h: 12, kind: 'water' },
      { x: 295, y: 366, w: 112, h: 12, kind: 'water' },
      { x: 495, y: 366, w: 112, h: 12, kind: 'lava' },
      { x: 410, y: 220, w: 108, h: 12, kind: 'acid' },
    ],
    gems: [
      { id: 'l2_g1', x: 290, y: FW_HEIGHT - 70, kind: 'fire' },
      { id: 'l2_g2', x: 490, y: FW_HEIGHT - 70, kind: 'water' },
      { id: 'l2_g3', x: 350, y: 332, kind: 'water' },
      { id: 'l2_g4', x: 550, y: 332, kind: 'fire' },
      { id: 'l2_g5', x: 464, y: 162, kind: 'fire' },
      { id: 'l2_g6', x: 640, y: 186, kind: 'water' },
    ],
    plates: [
      {
        id: 'l2_p1',
        x: 648,
        y: 366,
        w: 48,
        h: 8,
        color: '#A855F7',
        targetPlatformId: 'l2_elev_r',
      },
    ],
    levers: [
      {
        id: 'l2_lv1',
        x: 660,
        y: FW_HEIGHT - 28,
        color: '#A855F7',
        targetPlatformId: 'l2_elev_r',
      },
      {
        id: 'l2_lv2',
        x: 225,
        y: 374,
        color: '#22C55E',
        targetPlatformId: 'l2_elev_l',
      },
    ],
    platforms: [
      {
        id: 'l2_elev_r',
        w: 132,
        h: 16,
        restX: 748,
        restY: 474, // 58px above floor (532) — easy hop on!
        activeX: 748,
        activeY: 374, // flush with Tier 2!
        color: '#A855F7',
        speed: 185,
      },
      {
        id: 'l2_elev_l',
        w: 132,
        h: 16,
        restX: 34,
        restY: 374, // flush with Tier 2!
        activeX: 34,
        activeY: 228, // flush with Top Sanctuary!
        color: '#22C55E',
        speed: 180,
      },
    ],
    crates: [],
    slimes: [
      { id: 'l4_s1', x: 430, y: 206 - 20, w: 26, h: 20, minX: 355, maxX: 540, speed: 74, kind: 'acid' },
    ],
    doors: [
      { x: 752, y: 228 - 54, w: 42, h: 54, kind: 'fire' },
      { x: 818, y: 228 - 54, w: 42, h: 54, kind: 'water' },
    ],
  },

  // LEVEL 3: Câmara das Caixas
  // Ground 532: jump over small acid pit or push Crate 1 onto Plate 1 -> lifts Right Elevator (478 -> 386)
  // Tier 2 y=386 (x=175..730): push Crate 2 onto Plate 2 -> lifts Left Elevator (386 -> 252)
  // Tier 3 y=252 (x=175..735): hit Lever 1 -> lifts Right Top Elevator (252 -> 158) -> Top Doors (x=24..710, y=158)
  {
    id: 3,
    name: 'Câmara das Caixas',
    subtitle: 'Empurrem blocos de madeira para travar botões e liberar os elevadores',
    width: FW_WIDTH,
    height: FW_HEIGHT,
    fireSpawn: [54, FW_HEIGHT - 28 - HERO_H],
    waterSpawn: [106, FW_HEIGHT - 28 - HERO_H],
    walls: [
      ...borderWalls(),
      // Tier 2 (y=386) — open shafts on both left (24..175) and right (735..896)
      { x: 175, y: 386, w: 560, h: 20 },
      // Tier 3 (y=266) — open shafts on left (24..175) and right (735..896)
      { x: 175, y: 266, w: 560, h: 20 },
      // Top Sanctuary (y=154) — open shaft on right (735..896)
      { x: 24, y: 154, w: 706, h: 20 },
    ],
    hazards: [
      { x: 300, y: FW_HEIGHT - 36, w: 96, h: 12, kind: 'acid' },
      { x: 295, y: 378, w: 100, h: 12, kind: 'lava' },
      { x: 485, y: 378, w: 100, h: 12, kind: 'water' },
      { x: 390, y: 258, w: 112, h: 12, kind: 'lava' },
    ],
    gems: [
      { id: 'l3_g1', x: 348, y: FW_HEIGHT - 86, kind: 'fire' },
      { id: 'l3_g2', x: 345, y: 340, kind: 'fire' },
      { id: 'l3_g3', x: 535, y: 340, kind: 'water' },
      { id: 'l3_g4', x: 446, y: 218, kind: 'fire' },
      { id: 'l3_g5', x: 310, y: 114, kind: 'water' },
      { id: 'l3_g6', x: 420, y: 114, kind: 'fire' },
    ],
    plates: [
      {
        id: 'l3_p1',
        x: 642,
        y: FW_HEIGHT - 36,
        w: 50,
        h: 8,
        color: '#F59E0B',
        targetPlatformId: 'l3_elev1',
      },
      {
        id: 'l3_p2',
        x: 206,
        y: 378,
        w: 50,
        h: 8,
        color: '#38BDF8',
        targetPlatformId: 'l3_elev2',
      },
    ],
    levers: [
      {
        id: 'l3_lv1',
        x: 660,
        y: 266,
        color: '#EC4899',
        targetPlatformId: 'l3_elev3',
      },
    ],
    platforms: [
      {
        id: 'l3_elev1',
        w: 134,
        h: 16,
        restX: 748,
        restY: 476, // 56px above ground
        activeX: 748,
        activeY: 386, // flush with Tier 2
        color: '#F59E0B',
        speed: 185,
      },
      {
        id: 'l3_elev2',
        w: 134,
        h: 16,
        restX: 34,
        restY: 386, // flush with Tier 2
        activeX: 34,
        activeY: 266, // flush with Tier 3
        color: '#38BDF8',
        speed: 185,
      },
      {
        id: 'l3_elev3',
        w: 134,
        h: 16,
        restX: 748,
        restY: 266, // flush with Tier 3
        activeX: 748,
        activeY: 154, // flush with Top Sanctuary
        color: '#EC4899',
        speed: 185,
      },
    ],
    crates: [
      { id: 'l3_c1', x: 525, y: FW_HEIGHT - 28 - 34, size: 34 },
      { id: 'l3_c2', x: 618, y: 386 - 34, size: 34 },
    ],
    slimes: [
      { id: 'l3_s1', x: 240, y: 266 - 20, w: 26, h: 20, minX: 190, maxX: 355, speed: 68, kind: 'acid' },
    ],
    doors: [
      { x: 58, y: 154 - 54, w: 42, h: 54, kind: 'fire' },
      { x: 122, y: 154 - 54, w: 42, h: 54, kind: 'water' },
    ],
  },

  // LEVEL 4: Torre Gêmea
  // Symmetrical twin towers with ZERO blocking overhangs:
  // Ground 532 -> Each hero pulls lever for the other -> Elevator (restY=474 -> activeY=416) -> Ledge 1 (y=416)
  // -> Step up to Ledge 2 (y=338, delta=78px, open clearance!) -> Pull top lever -> Outer elevators lift from 338 to 206!
  {
    id: 4,
    name: 'Torre Gêmea',
    subtitle: 'Caminhos espelhados — cada herói libera o elevador do parceiro até a ponte central',
    width: FW_WIDTH,
    height: FW_HEIGHT,
    fireSpawn: [58, FW_HEIGHT - 28 - HERO_H],
    waterSpawn: [828, FW_HEIGHT - 28 - HERO_H],
    walls: [
      ...borderWalls(),
      // Central pillar separating lower halves (y=280..532)
      { x: 448, y: 280, w: 24, h: 252 },
      // Left Fire tower ledges: Ledge 1 (x=24..285, y=416), Ledge 2 (x=265..448, y=338, delta 78px, clear climb!)
      { x: 24, y: 416, w: 250, h: 20 },
      { x: 175, y: 338, w: 273, h: 20 },
      // Right Water tower ledges: Ledge 1 (x=646..896, y=416), Ledge 2 (x=472..745, y=338, delta 78px)
      { x: 646, y: 416, w: 250, h: 20 },
      { x: 472, y: 338, w: 273, h: 20 },
      // Upper shared bridge (y=206, x=165..755) — outer shafts 24..165 and 755..896 completely open!
      { x: 165, y: 206, w: 590, h: 20 },
    ],
    hazards: [
      { x: 150, y: FW_HEIGHT - 36, w: 112, h: 12, kind: 'lava' },
      { x: 658, y: FW_HEIGHT - 36, w: 112, h: 12, kind: 'water' },
      { x: 235, y: 198, w: 96, h: 12, kind: 'water' },
      { x: 589, y: 198, w: 96, h: 12, kind: 'lava' },
    ],
    gems: [
      { id: 'l4_g1', x: 206, y: FW_HEIGHT - 70, kind: 'fire' },
      { id: 'l4_g2', x: 714, y: FW_HEIGHT - 70, kind: 'water' },
      { id: 'l4_g3', x: 115, y: 376, kind: 'fire' },
      { id: 'l4_g4', x: 805, y: 376, kind: 'water' },
      { id: 'l4_g5', x: 283, y: 160, kind: 'water' },
      { id: 'l4_g6', x: 637, y: 160, kind: 'fire' },
    ],
    plates: [],
    levers: [
      { id: 'l4_lv1', x: 356, y: FW_HEIGHT - 28, color: '#38BDF8', targetPlatformId: 'l4_er' },
      { id: 'l4_lv2', x: 564, y: FW_HEIGHT - 28, color: '#F97316', targetPlatformId: 'l4_el' },
      { id: 'l4_lv3', x: 365, y: 338, color: '#22C55E', targetPlatformId: 'l4_top_r' },
      { id: 'l4_lv4', x: 555, y: 338, color: '#A855F7', targetPlatformId: 'l4_top_l' },
    ],
    platforms: [
      {
        id: 'l4_el',
        w: 114,
        h: 16,
        restX: 294,
        restY: 474, // 58px above floor
        activeX: 294,
        activeY: 416, // flush with Ledge 1
        color: '#F97316',
        speed: 190,
      },
      {
        id: 'l4_er',
        w: 114,
        h: 16,
        restX: 512,
        restY: 474,
        activeX: 512,
        activeY: 416,
        color: '#38BDF8',
        speed: 190,
      },
      {
        id: 'l4_top_l',
        w: 122,
        h: 16,
        restX: 34,
        restY: 338, // flush with Ledge 2!
        activeX: 34,
        activeY: 206, // flush with Top Bridge!
        color: '#A855F7',
        speed: 180,
      },
      {
        id: 'l4_top_r',
        w: 122,
        h: 16,
        restX: 764,
        restY: 338,
        activeX: 764,
        activeY: 206,
        color: '#22C55E',
        speed: 180,
      },
    ],
    crates: [],
    slimes: [
      { id: 'l4_s1', x: 430, y: 206 - 20, w: 26, h: 20, minX: 355, maxX: 540, speed: 74, kind: 'acid' },
    ],
    doors: [
      { x: 406, y: 206 - 54, w: 42, h: 54, kind: 'fire' },
      { x: 472, y: 206 - 54, w: 42, h: 54, kind: 'water' },
    ],
  },

  // LEVEL 5: Santuário Final
  // Ground 532 -> Crate on Plate 1 lifts E1 (474 -> 394) -> Tier 2 y=394 (x=175..735)
  // -> Step/Plate 2 lifts E2 on left (394 -> 278) -> Tier 3 y=278 (x=175..735)
  // -> Lever 1 lifts E3 on right (278 -> 158) -> Top Sanctuary y=158 (x=265..735)
  {
    id: 5,
    name: 'Santuário Final',
    subtitle: 'O desafio supremo do Templo: caixa, 3 elevadores, pools elementais e 8 gemas',
    width: FW_WIDTH,
    height: FW_HEIGHT,
    fireSpawn: [54, FW_HEIGHT - 28 - HERO_H],
    waterSpawn: [104, FW_HEIGHT - 28 - HERO_H],
    walls: [
      ...borderWalls(),
      // Tier 2 (y=394) — open shafts left (24..175) & right (735..896)
      { x: 175, y: 394, w: 560, h: 20 },
      // Tier 3 (y=278) — open shafts left (24..175) & right (735..896)
      { x: 175, y: 278, w: 560, h: 20 },
      // Top Sanctuary (y=158) — open shaft right (735..896)
      { x: 265, y: 158, w: 470, h: 20 },
    ],
    hazards: [
      { x: 200, y: FW_HEIGHT - 36, w: 94, h: 12, kind: 'lava' },
      { x: 350, y: FW_HEIGHT - 36, w: 94, h: 12, kind: 'water' },
      { x: 495, y: FW_HEIGHT - 36, w: 86, h: 12, kind: 'acid' },
      { x: 270, y: 386, w: 96, h: 12, kind: 'water' },
      { x: 485, y: 386, w: 96, h: 12, kind: 'lava' },
      { x: 395, y: 270, w: 102, h: 12, kind: 'acid' },
    ],
    gems: [
      { id: 'l5_g1', x: 247, y: FW_HEIGHT - 70, kind: 'fire' },
      { id: 'l5_g2', x: 397, y: FW_HEIGHT - 70, kind: 'water' },
      { id: 'l5_g3', x: 318, y: 348, kind: 'water' },
      { id: 'l5_g4', x: 533, y: 348, kind: 'fire' },
      { id: 'l5_g5', x: 446, y: 214, kind: 'fire' },
      { id: 'l5_g6', x: 310, y: 234, kind: 'water' },
      { id: 'l5_g7', x: 340, y: 114, kind: 'fire' },
      { id: 'l5_g8', x: 650, y: 114, kind: 'water' },
    ],
    plates: [
      {
        id: 'l5_p1',
        x: 668,
        y: FW_HEIGHT - 36,
        w: 48,
        h: 8,
        color: '#F59E0B',
        targetPlatformId: 'l5_e1',
      },
      {
        id: 'l5_p2',
        x: 202,
        y: 386,
        w: 48,
        h: 8,
        color: '#38BDF8',
        targetPlatformId: 'l5_e2',
      },
    ],
    levers: [
      {
        id: 'l5_lv1',
        x: 662,
        y: 278,
        color: '#A855F7',
        targetPlatformId: 'l5_e3',
      },
    ],
    platforms: [
      {
        id: 'l5_e1',
        w: 132,
        h: 16,
        restX: 748,
        restY: 474, // 58px above floor
        activeX: 748,
        activeY: 394, // flush with Tier 2
        color: '#F59E0B',
        speed: 190,
      },
      {
        id: 'l5_e2',
        w: 132,
        h: 16,
        restX: 34,
        restY: 394, // flush with Tier 2
        activeX: 34,
        activeY: 278, // flush with Tier 3
        color: '#38BDF8',
        speed: 185,
      },
      {
        id: 'l5_e3',
        w: 132,
        h: 16,
        restX: 748,
        restY: 278, // flush with Tier 3
        activeX: 748,
        activeY: 158, // flush with Top Sanctuary
        color: '#A855F7',
        speed: 185,
      },
    ],
    crates: [{ id: 'l5_c1', x: 616, y: FW_HEIGHT - 28 - 32, size: 32 }],
    slimes: [
      { id: 'l5_s1', x: 260, y: 278 - 20, w: 26, h: 20, minX: 190, maxX: 365, speed: 76, kind: 'lava' },
      { id: 'l5_s2', x: 540, y: 278 - 20, w: 26, h: 20, minX: 515, maxX: 640, speed: 76, kind: 'water' },
    ],
    doors: [
      { x: 438, y: 158 - 54, w: 42, h: 54, kind: 'fire' },
      { x: 512, y: 158 - 54, w: 42, h: 54, kind: 'water' },
    ],
  },
];

// Bonus expansion levels (Phases 6, 7, 8) featuring elemental portals, timed buttons & auto-patrol platforms
export const FIRE_WATER_BONUS_LEVELS: FireWaterLevelDef[] = [
  // LEVEL 6: Câmara dos Portais
  {
    id: 6,
    name: 'Câmara dos Portais',
    subtitle: 'Use os portais elementais para cruzar abismos e abrir o caminho do parceiro',
    width: FW_WIDTH,
    height: FW_HEIGHT,
    fireSpawn: [54, FW_HEIGHT - 28 - HERO_H],
    waterSpawn: [106, FW_HEIGHT - 28 - HERO_H],
    walls: [
      ...borderWalls(),
      // Lower right step (532 -> 468, delta 64)
      { x: 745, y: 468, w: 151, h: 20 },
      // Tier 2 split ledges (y=396) with central acid pit
      { x: 24, y: 396, w: 340, h: 20 },
      { x: 556, y: 396, w: 340, h: 20 },
      // Tier 3 central sanctuary (y=276)
      { x: 175, y: 276, w: 570, h: 20 },
      // Top Sanctuary (y=164)
      { x: 24, y: 164, w: 726, h: 20 },
    ],
    hazards: [
      { x: 245, y: FW_HEIGHT - 36, w: 108, h: 12, kind: 'lava' },
      { x: 455, y: FW_HEIGHT - 36, w: 108, h: 12, kind: 'water' },
      { x: 375, y: 268, w: 140, h: 12, kind: 'acid' },
    ],
    gems: [
      { id: 'l6_g1', x: 299, y: FW_HEIGHT - 70, kind: 'fire' },
      { id: 'l6_g2', x: 509, y: FW_HEIGHT - 70, kind: 'water' },
      { id: 'l6_g3', x: 160, y: 356, kind: 'fire' },
      { id: 'l6_g4', x: 720, y: 356, kind: 'water' },
      { id: 'l6_g5', x: 290, y: 234, kind: 'water' },
      { id: 'l6_g6', x: 600, y: 234, kind: 'fire' },
      { id: 'l6_g7', x: 320, y: 122, kind: 'fire' },
      { id: 'l6_g8', x: 480, y: 122, kind: 'water' },
    ],
    plates: [
      {
        id: 'l6_p1',
        x: 220,
        y: 268,
        w: 48,
        h: 8,
        color: '#A855F7',
        targetPlatformId: 'l6_bridge',
        timedHoldSec: 4.5,
      },
    ],
    levers: [
      {
        id: 'l6_lv1',
        x: 680,
        y: 276,
        color: '#38BDF8',
        targetPlatformId: 'l6_elev_top',
      },
    ],
    platforms: [
      {
        id: 'l6_bridge',
        w: 152,
        h: 16,
        restX: 370,
        restY: 220,
        activeX: 370,
        activeY: 262,
        color: '#A855F7',
        speed: 195,
      },
      {
        id: 'l6_elev_top',
        w: 128,
        h: 16,
        restX: 756,
        restY: 276,
        activeX: 756,
        activeY: 164,
        color: '#38BDF8',
        speed: 185,
      },
    ],
    portals: [
      {
        id: 'l6_pt_fire',
        x: 816,
        y: 416,
        w: 32,
        h: 50,
        targetX: 72,
        targetY: 396 - HERO_H - 4,
        color: '#F97316',
        allowedHero: 'fire',
      },
      {
        id: 'l6_pt_water',
        x: 74,
        y: 344,
        w: 32,
        h: 50,
        targetX: 620,
        targetY: 396 - HERO_H - 4,
        color: '#38BDF8',
        allowedHero: 'both',
      },
      {
        id: 'l6_pt_up',
        x: 824,
        y: 344,
        w: 32,
        h: 50,
        targetX: 210,
        targetY: 276 - HERO_H - 4,
        color: '#C084FC',
        allowedHero: 'both',
      },
    ],
    crates: [],
    slimes: [
      { id: 'l4_s1', x: 430, y: 206 - 20, w: 26, h: 20, minX: 355, maxX: 540, speed: 74, kind: 'acid' },
    ],
    doors: [
      { x: 64, y: 164 - 54, w: 42, h: 54, kind: 'fire' },
      { x: 132, y: 164 - 54, w: 42, h: 54, kind: 'water' },
    ],
  },

  // LEVEL 7: Relógio do Templo
  {
    id: 7,
    name: 'Relógio do Templo',
    subtitle: 'Botões temporizados e plataformas móveis exigem sincronia rápida entre os heróis',
    width: FW_WIDTH,
    height: FW_HEIGHT,
    fireSpawn: [54, FW_HEIGHT - 28 - HERO_H],
    waterSpawn: [106, FW_HEIGHT - 28 - HERO_H],
    walls: [
      ...borderWalls(),
      // Tier 2 (y=404)
      { x: 175, y: 404, w: 560, h: 20 },
      // Tier 3 (y=286)
      { x: 175, y: 286, w: 560, h: 20 },
      // Top Sanctuary (y=164)
      { x: 175, y: 164, w: 721, h: 20 },
    ],
    hazards: [
      { x: 230, y: FW_HEIGHT - 36, w: 104, h: 12, kind: 'lava' },
      { x: 430, y: FW_HEIGHT - 36, w: 104, h: 12, kind: 'water' },
      { x: 300, y: 396, w: 106, h: 12, kind: 'acid' },
      { x: 510, y: 396, w: 106, h: 12, kind: 'lava' },
      { x: 395, y: 278, w: 112, h: 12, kind: 'water' },
    ],
    gems: [
      { id: 'l7_g1', x: 282, y: FW_HEIGHT - 70, kind: 'fire' },
      { id: 'l7_g2', x: 482, y: FW_HEIGHT - 70, kind: 'water' },
      { id: 'l7_g3', x: 353, y: 344, kind: 'water' },
      { id: 'l7_g4', x: 563, y: 356, kind: 'fire' },
      { id: 'l7_g5', x: 451, y: 242, kind: 'water' },
      { id: 'l7_g6', x: 640, y: 242, kind: 'fire' },
      { id: 'l7_g7', x: 420, y: 122, kind: 'fire' },
      { id: 'l7_g8', x: 560, y: 122, kind: 'water' },
    ],
    plates: [
      {
        id: 'l7_p1',
        x: 635,
        y: FW_HEIGHT - 36,
        w: 52,
        h: 8,
        color: '#F59E0B',
        targetPlatformId: 'l7_e1',
        timedHoldSec: 5.0,
      },
      {
        id: 'l7_p2',
        x: 205,
        y: 396,
        w: 52,
        h: 8,
        color: '#38BDF8',
        targetPlatformId: 'l7_e2',
        timedHoldSec: 5.0,
      },
      {
        id: 'l7_p3',
        x: 642,
        y: 278,
        w: 52,
        h: 8,
        color: '#EC4899',
        targetPlatformId: 'l7_e3',
        timedHoldSec: 5.5,
      },
    ],
    levers: [],
    platforms: [
      {
        id: 'l7_e1',
        w: 132,
        h: 16,
        restX: 748,
        restY: 476,
        activeX: 748,
        activeY: 404,
        color: '#F59E0B',
        speed: 195,
      },
      {
        id: 'l7_e2',
        w: 132,
        h: 16,
        restX: 34,
        restY: 404,
        activeX: 34,
        activeY: 286,
        color: '#38BDF8',
        speed: 195,
      },
      {
        id: 'l7_e3',
        w: 132,
        h: 16,
        restX: 34,
        restY: 286,
        activeX: 34,
        activeY: 164,
        color: '#EC4899',
        speed: 190,
      },
      {
        id: 'l7_patrol',
        w: 112,
        h: 14,
        restX: 255,
        restY: 350,
        activeX: 435,
        activeY: 350,
        color: '#22C55E',
        speed: 120,
        autoCycle: true,
      },
    ],
    portals: [],
    crates: [],
    slimes: [
      { id: 'l4_s1', x: 430, y: 206 - 20, w: 26, h: 20, minX: 355, maxX: 540, speed: 74, kind: 'acid' },
    ],
    doors: [
      { x: 748, y: 164 - 54, w: 42, h: 54, kind: 'fire' },
      { x: 816, y: 164 - 54, w: 42, h: 54, kind: 'water' },
    ],
  },

  // LEVEL 8: Cidadela do Eclipse
  {
    id: 8,
    name: 'Cidadela do Eclipse',
    subtitle: 'O teste supremo: portais elementais, botões temporizados, plataforma automática e caixa',
    width: FW_WIDTH,
    height: FW_HEIGHT,
    fireSpawn: [54, FW_HEIGHT - 28 - HERO_H],
    waterSpawn: [106, FW_HEIGHT - 28 - HERO_H],
    walls: [
      ...borderWalls(),
      // Tier 2 (y=402)
      { x: 175, y: 402, w: 560, h: 20 },
      // Tier 3 (y=282)
      { x: 175, y: 282, w: 560, h: 20 },
      // Top Sanctuary (y=160)
      { x: 245, y: 160, w: 495, h: 20 },
    ],
    hazards: [
      { x: 205, y: FW_HEIGHT - 36, w: 96, h: 12, kind: 'lava' },
      { x: 355, y: FW_HEIGHT - 36, w: 96, h: 12, kind: 'water' },
      { x: 505, y: FW_HEIGHT - 36, w: 86, h: 12, kind: 'acid' },
      { x: 270, y: 394, w: 100, h: 12, kind: 'water' },
      { x: 485, y: 394, w: 100, h: 12, kind: 'lava' },
      { x: 390, y: 274, w: 112, h: 12, kind: 'acid' },
    ],
    gems: [
      { id: 'l8_g1', x: 253, y: FW_HEIGHT - 70, kind: 'fire' },
      { id: 'l8_g2', x: 403, y: FW_HEIGHT - 70, kind: 'water' },
      { id: 'l8_g3', x: 320, y: 354, kind: 'water' },
      { id: 'l8_g4', x: 535, y: 354, kind: 'fire' },
      { id: 'l8_g5', x: 446, y: 222, kind: 'fire' },
      { id: 'l8_g6', x: 300, y: 240, kind: 'water' },
      { id: 'l8_g7', x: 320, y: 118, kind: 'fire' },
      { id: 'l8_g8', x: 640, y: 118, kind: 'water' },
    ],
    plates: [
      {
        id: 'l8_p1',
        x: 668,
        y: FW_HEIGHT - 36,
        w: 48,
        h: 8,
        color: '#F59E0B',
        targetPlatformId: 'l8_e1',
        timedHoldSec: 4.5,
      },
      {
        id: 'l8_p2',
        x: 205,
        y: 394,
        w: 48,
        h: 8,
        color: '#38BDF8',
        targetPlatformId: 'l8_e2',
        timedHoldSec: 5.0,
      },
    ],
    levers: [
      {
        id: 'l8_lv1',
        x: 664,
        y: 282,
        color: '#C084FC',
        targetPlatformId: 'l8_e3',
      },
    ],
    platforms: [
      {
        id: 'l8_e1',
        w: 132,
        h: 16,
        restX: 748,
        restY: 474,
        activeX: 748,
        activeY: 402,
        color: '#F59E0B',
        speed: 195,
      },
      {
        id: 'l8_e2',
        w: 132,
        h: 16,
        restX: 34,
        restY: 402,
        activeX: 34,
        activeY: 282,
        color: '#38BDF8',
        speed: 195,
      },
      {
        id: 'l8_e3',
        w: 132,
        h: 16,
        restX: 748,
        restY: 282,
        activeX: 748,
        activeY: 160,
        color: '#C084FC',
        speed: 190,
      },
      {
        id: 'l8_auto',
        w: 112,
        h: 14,
        restX: 350,
        restY: 228,
        activeX: 520,
        activeY: 228,
        color: '#22C55E',
        speed: 115,
        autoCycle: true,
      },
    ],
    portals: [
      {
        id: 'l8_pt_1',
        x: 682,
        y: 350,
        w: 32,
        h: 50,
        targetX: 220,
        targetY: 282 - HERO_H - 4,
        color: '#C084FC',
        allowedHero: 'both',
      },
    ],
    crates: [{ id: 'l8_c1', x: 616, y: FW_HEIGHT - 28 - 32, size: 32 }],
    doors: [
      { x: 438, y: 160 - 54, w: 42, h: 54, kind: 'fire' },
      { x: 512, y: 160 - 54, w: 42, h: 54, kind: 'water' },
    ],
  },
];

export const ALL_FIRE_WATER_LEVELS: FireWaterLevelDef[] = [
  ...FIRE_WATER_LEVELS,
  ...FIRE_WATER_BONUS_LEVELS,
];

function createHero(kind: HeroKind, spawn: [number, number]): HeroEntity {
  return {
    kind,
    x: spawn[0],
    y: spawn[1],
    w: HERO_W,
    h: HERO_H,
    vx: 0,
    vy: 0,
    onGround: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    facing: 1,
    squashX: 1,
    squashY: 1,
    inDoor: false,
    walkPhase: 0,
  };
}

export function createFireWaterStateFromDef(
  def: FireWaterLevelDef,
  levelIndex = 0
): FireWaterState {
  return {
    levelIndex,
    phase: 'playing',
    deathReason: null,
    elapsedSec: 0,
    fire: createHero('fire', def.fireSpawn),
    water: createHero('water', def.waterSpawn),
    walls: def.walls.map((w) => ({ ...w })),
    hazards: def.hazards.map((h) => ({ ...h })),
    gems: def.gems.map((g) => ({ ...g, collected: false })),
    plates: def.plates.map((p) => ({ ...p, pressed: false, holdTimer: 0 })),
    levers: def.levers.map((l) => ({ ...l, active: false, cooldown: 0 })),
    platforms: def.platforms.map((p) => ({ ...p, x: p.restX, y: p.restY })),
    portals: (def.portals || []).map((pt) => ({ ...pt, cooldown: 0 })),
    slimes: (def.slimes || []).map((s) => ({ ...s, vx: s.speed, phase: 0 })),
    crates: def.crates.map((c) => ({
      id: c.id,
      x: c.x,
      y: c.y,
      w: c.size || 32,
      h: c.size || 32,
      vx: 0,
      vy: 0,
    })),
    doors: def.doors.map((d) => ({ ...d })),
    events: [],
  };
}

export function createFireWaterState(levelIndex = 0): FireWaterState {
  const safeIdx = Math.max(0, Math.min(ALL_FIRE_WATER_LEVELS.length - 1, levelIndex));
  return createFireWaterStateFromDef(ALL_FIRE_WATER_LEVELS[safeIdx], safeIdx);
}

const TEMPLE_ADJECTIVES = [
  'Santuário',
  'Câmara',
  'Cidadela',
  'Labirinto',
  'Abismo',
  'Altar',
  'Catacumba',
];

const TEMPLE_THEMES = [
  'das Chamas',
  'das Marés',
  'do Eclipse',
  'de Obsidiana',
  'de Safira',
  'dos Cristais',
  'Primordial',
];

export function generateRandomFireWaterLevel(
  stageNumber = 1,
  rng: () => number = Math.random
): FireWaterLevelDef {
  const mirrored = rng() < 0.5;
  const fx = (x: number, w = 0) => (mirrored ? FW_WIDTH - x - w : x);
  const floorY = FW_HEIGHT - 28; // 532
  const tier1Y = 418;
  const tier2Y = 304;
  const tier3Y = 190;
  const topY = 124;

  const walls: RectBox[] = [
    ...borderWalls(),
    // Stepping stone floor -> tier 1 (delta 58px)
    { x: fx(744, 118), y: floorY - 58, w: 118, h: 18 },
    // Tier 1 main span (leaves open shaft on far side)
    { x: fx(164, 608), y: tier1Y, w: 608, h: 18 },
    // Stepping stone tier 1 -> tier 2 (delta 58px)
    { x: fx(46, 110), y: tier1Y - 58, w: 110, h: 18 },
    // Tier 2 main span
    { x: fx(158, 600), y: tier2Y, w: 600, h: 18 },
    // Tier 3 upper ledge (reached via elevator or jump step)
    { x: fx(58, 490), y: tier3Y, w: 490, h: 18 },
    // Top sanctuary for doors (delta 66px from tier 3)
    { x: fx(548, 306), y: topY, w: 306, h: 18 },
  ];

  // Randomized elemental pools (guaranteed jumpable width <= 88px and never under spawns)
  const poolPool: HazardKind[] = ['lava', 'water', 'acid'];
  const pickHazard = (fallback: HazardKind): HazardKind =>
    poolPool[Math.floor(rng() * poolPool.length)] || fallback;

  const h1 = rng() < 0.5 ? 'lava' : 'water';
  const h2 = h1 === 'lava' ? 'water' : 'lava';
  const h3 = pickHazard('acid');
  const h4 = h3 === 'lava' ? 'water' : 'lava';

  const shift1 = Math.round((rng() - 0.5) * 44);
  const shift2 = Math.round((rng() - 0.5) * 44);
  const shift3 = Math.round((rng() - 0.5) * 36);

  const hazards: HazardZone[] = [
    { x: fx(258 + shift1, 82), y: floorY - 12, w: 82, h: 12, kind: h1 },
    { x: fx(484 + shift2, 82), y: floorY - 12, w: 82, h: 12, kind: h2 },
    { x: fx(320 + shift3, 86), y: tier1Y - 12, w: 86, h: 12, kind: h3 },
    { x: fx(470 - shift3, 82), y: tier2Y - 12, w: 82, h: 12, kind: h4 },
  ];

  const accentPalette = ['#F59E0B', '#38BDF8', '#A855F7', '#FB7185'];
  const c1 = accentPalette[Math.floor(rng() * accentPalette.length)];
  const c2 = accentPalette[(Math.floor(rng() * accentPalette.length) + 1) % accentPalette.length];

  // Cooperative moving elevator bridging Tier 2 right side -> Tier 3 / Top Sanctuary
  const platId = `rnd_elev_${stageNumber}`;
  const elevW = 114;
  const elevX = fx(766, elevW);
  const platforms: Array<Omit<MovingPlatform, 'x' | 'y'>> = [
    {
      id: platId,
      w: elevW,
      h: 16,
      restX: elevX,
      restY: tier2Y,
      activeX: elevX,
      activeY: tier3Y,
      color: c1,
      speed: 170,
    },
  ];

  const plates: Array<Omit<PressurePlate, 'pressed'>> = [
    {
      id: `rnd_plate_${stageNumber}`,
      x: fx(214, 52),
      y: tier2Y - 8,
      w: 52,
      h: 8,
      color: c1,
      targetPlatformId: platId,
    },
  ];

  const levers: Array<Omit<LeverSwitch, 'active' | 'cooldown'>> = [
    {
      id: `rnd_lever_${stageNumber}`,
      x: fx(620, 0),
      y: tier1Y,
      color: c2,
      targetPlatformId: platId,
    },
  ];

  const crates =
    rng() < 0.65
      ? [{ id: `rnd_crate_${stageNumber}`, x: fx(640, 32), y: floorY - 32, size: 32 }]
      : [];

  const gems: Array<{ id: string; x: number; y: number; kind: HeroKind }> = [
    { id: 'rg1', x: fx(299 + shift1, 0), y: floorY - 42, kind: h1 === 'lava' ? 'fire' : 'water' },
    { id: 'rg2', x: fx(525 + shift2, 0), y: floorY - 42, kind: h2 === 'lava' ? 'fire' : 'water' },
    { id: 'rg3', x: fx(363 + shift3, 0), y: tier1Y - 46, kind: 'fire' },
    { id: 'rg4', x: fx(540, 0), y: tier1Y - 36, kind: 'water' },
    { id: 'rg5', x: fx(310, 0), y: tier2Y - 36, kind: 'fire' },
    { id: 'rg6', x: fx(511 - shift3, 0), y: tier2Y - 46, kind: 'water' },
    { id: 'rg7', x: fx(220, 0), y: tier3Y - 36, kind: 'fire' },
    { id: 'rg8', x: fx(390, 0), y: tier3Y - 36, kind: 'water' },
  ];

  const doors: ExitDoor[] = [
    { x: fx(636, 42), y: topY - 54, w: 42, h: 54, kind: 'fire' },
    { x: fx(720, 42), y: topY - 54, w: 42, h: 54, kind: 'water' },
  ];

  const adj = TEMPLE_ADJECTIVES[Math.floor(rng() * TEMPLE_ADJECTIVES.length)];
  const thm = TEMPLE_THEMES[Math.floor(rng() * TEMPLE_THEMES.length)];

  return {
    id: 100 + stageNumber,
    name: `${adj} ${thm}`,
    subtitle: `Templo Aleatório #${stageNumber} · Suba pelos andares cooperativos até as portas`,
    width: FW_WIDTH,
    height: FW_HEIGHT,
    fireSpawn: [fx(56, HERO_W), floorY - HERO_H],
    waterSpawn: [fx(104, HERO_W), floorY - HERO_H],
    walls,
    hazards,
    gems,
    plates,
    levers,
    platforms,
    crates,
    doors,
  };
}

function aabbOverlap(a: RectBox, b: RectBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function isHazardLethalToHero(hero: HeroKind, hazard: HazardKind): boolean {
  if (hazard === 'acid') return true;
  if (hero === 'fire' && hazard === 'water') return true;
  if (hero === 'water' && hazard === 'lava') return true;
  return false;
}

function resolveEntityCollisions(
  entity: { x: number; y: number; w: number; h: number; vx: number; vy: number },
  solids: RectBox[],
  dt: number
): { landed: boolean; onGround: boolean } {
  let onGround = false;
  let landed = false;

  // Horizontal pass
  entity.x += entity.vx * dt;
  for (const s of solids) {
    if (aabbOverlap(entity, s)) {
      if (entity.vx > 0) {
        entity.x = s.x - entity.w;
      } else if (entity.vx < 0) {
        entity.x = s.x + s.w;
      }
      entity.vx = 0;
    }
  }

  // Vertical pass
  const prevVy = entity.vy;
  entity.y += entity.vy * dt;
  for (const s of solids) {
    if (aabbOverlap(entity, s)) {
      if (entity.vy > 0) {
        entity.y = s.y - entity.h;
        if (prevVy > 110) landed = true;
        entity.vy = 0;
        onGround = true;
      } else if (entity.vy < 0) {
        entity.y = s.y + s.h;
        entity.vy = 0;
      }
    }
  }

  return { landed, onGround };
}

export function stepFireWaterState(
  state: FireWaterState,
  input: DualHeroInput,
  rawDt: number
): FireWaterState {
  state.events = [];
  if (state.phase !== 'playing') return state;

  const dt = Math.min(rawDt, 0.05);
  state.elapsedSec += dt;

  // 1. Update pressure plates & levers -> determine active platform targets
  for (const lv of state.levers) {
    if (lv.cooldown > 0) lv.cooldown = Math.max(0, lv.cooldown - dt);
    const leverBox: RectBox = { x: lv.x - 16, y: lv.y - 26, w: 32, h: 26 };
    const touched =
      aabbOverlap(state.fire, leverBox) || aabbOverlap(state.water, leverBox);
    if (touched && lv.cooldown === 0) {
      lv.active = !lv.active;
      lv.cooldown = 0.55;
      state.events.push('switch');
    }
  }

  for (const p of state.plates) {
    const plateHit: RectBox = { x: p.x - 2, y: p.y - 6, w: p.w + 4, h: p.h + 8 };
    const wasPressed = p.pressed;
    const physicallyPressed =
      aabbOverlap(state.fire, plateHit) ||
      aabbOverlap(state.water, plateHit) ||
      state.crates.some((c) => aabbOverlap(c, plateHit));
    if (p.timedHoldSec && p.timedHoldSec > 0) {
      if (physicallyPressed) {
        p.holdTimer = p.timedHoldSec;
        p.pressed = true;
      } else if ((p.holdTimer ?? 0) > 0) {
        p.holdTimer = Math.max(0, (p.holdTimer ?? 0) - dt);
        p.pressed = p.holdTimer > 0;
      } else {
        p.pressed = false;
      }
    } else {
      p.pressed = physicallyPressed;
    }
    if (p.pressed && !wasPressed) state.events.push('switch');
  }

  // 2. Move elevators/bridges smoothly and track deltas so riding heroes move with them
  const platDeltas = new Map<string, [number, number]>();
  for (const plat of state.platforms) {
    let tx: number;
    let ty: number;
    if (plat.autoCycle) {
      const span = Math.max(1, Math.hypot(plat.activeX - plat.restX, plat.activeY - plat.restY));
      const t = 0.5 - 0.5 * Math.cos((state.elapsedSec * plat.speed) / span * Math.PI * 0.7);
      tx = plat.restX + (plat.activeX - plat.restX) * t;
      ty = plat.restY + (plat.activeY - plat.restY) * t;
    } else {
      const activated =
        state.plates.some((p) => p.targetPlatformId === plat.id && p.pressed) ||
        state.levers.some((l) => l.targetPlatformId === plat.id && l.active);
      tx = activated ? plat.activeX : plat.restX;
      ty = activated ? plat.activeY : plat.restY;
    }
    const dx = tx - plat.x;
    const dy = ty - plat.y;
    const dist = Math.hypot(dx, dy);
    const step = plat.autoCycle ? dist : plat.speed * dt;
    let mx = 0;
    let my = 0;
    if (dist <= step) {
      mx = dx;
      my = dy;
    } else if (dist > 0.01) {
      mx = (dx / dist) * step;
      my = (dy / dist) * step;
    }
    plat.x += mx;
    plat.y += my;
    platDeltas.set(plat.id, [mx, my]);
  }

  // Carry heroes standing on moving platforms
  const carryOnPlatforms = (ent: { x: number; y: number; w: number; h: number }) => {
    for (const plat of state.platforms) {
      const [mx, my] = platDeltas.get(plat.id) || [0, 0];
      if (mx === 0 && my === 0) continue;
      const feetY = ent.y + ent.h;
      const horiz = ent.x + ent.w > plat.x + 2 && ent.x < plat.x + plat.w - 2;
      if (horiz && Math.abs(feetY - (plat.y - my)) <= 6) {
        ent.x += mx;
        ent.y += my;
      }
    }
  };
  carryOnPlatforms(state.fire);
  carryOnPlatforms(state.water);
  for (const crate of state.crates) {
    carryOnPlatforms(crate);
  }

  // 3. Pushable crates physics
  const staticSolids: RectBox[] = [...state.walls, ...state.platforms];
  for (const crate of state.crates) {
    // Check if either hero pushes the crate horizontally
    let pushVx = 0;
    for (const hero of [state.fire, state.water]) {
      const verticallyAligned = hero.y + hero.h > crate.y + 4 && hero.y < crate.y + crate.h - 4;
      if (!verticallyAligned) continue;
      if (hero.vx > 0 && Math.abs(hero.x + hero.w - crate.x) < 6) {
        pushVx = 125;
      } else if (hero.vx < 0 && Math.abs(hero.x - (crate.x + crate.w)) < 6) {
        pushVx = -125;
      }
    }
    crate.vx = pushVx;
    crate.vy = Math.min(700, crate.vy + GRAVITY * dt);
    resolveEntityCollisions(crate, staticSolids, dt);
  }

  // 4. Update both heroes with coyote time (~100ms), jump buffering (~120ms) & variable jump height
  const heroSolids: RectBox[] = [...staticSolids, ...state.crates];
  const triggerJump = (hero: HeroEntity) => {
    hero.vy = JUMP_VEL;
    hero.onGround = false;
    hero.coyoteTimer = 0;
    hero.jumpBuffer = 0;
    hero.squashX = 0.82;
    hero.squashY = 1.2;
    state.events.push('jump');
  };

  const stepHero = (
    hero: HeroEntity,
    left: boolean,
    right: boolean,
    jumpHeld: boolean,
    jumpPressed: boolean
  ) => {
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    const targetVx = dir * MOVE_SPEED;
    const accel = hero.onGround
      ? dir !== 0
        ? GROUND_ACCEL
        : GROUND_DECEL
      : dir !== 0
        ? AIR_ACCEL
        : AIR_DECEL;
    const maxDelta = accel * dt;
    if (Math.abs(targetVx - hero.vx) <= maxDelta) {
      hero.vx = targetVx;
    } else {
      hero.vx += Math.sign(targetVx - hero.vx) * maxDelta;
    }

    if (dir !== 0) {
      hero.facing = dir > 0 ? 1 : -1;
      hero.walkPhase += dt * 11;
    }

    hero.coyoteTimer = hero.onGround ? COYOTE_TIME_SEC : Math.max(0, hero.coyoteTimer - dt);
    hero.jumpBuffer = jumpPressed ? JUMP_BUFFER_SEC : Math.max(0, hero.jumpBuffer - dt);

    let jumpedThisFrame = false;
    if (hero.jumpBuffer > 0 && hero.coyoteTimer > 0) {
      triggerJump(hero);
      jumpedThisFrame = true;
    }

    // Variable jump cut on early release
    if (!jumpHeld && hero.vy < -180) {
      hero.vy *= 0.65;
    }

    hero.vy = Math.min(760, hero.vy + GRAVITY * dt);
    const res = resolveEntityCollisions(hero, heroSolids, dt);
    hero.onGround = res.onGround;
    if (res.onGround) {
      hero.coyoteTimer = COYOTE_TIME_SEC;
      if (res.landed) {
        hero.squashX = 1.2;
        hero.squashY = 0.8;
        state.events.push('land');
      }
      // Execute buffered pre-land jump immediately on touchdown with zero frame lag
      if (!jumpedThisFrame && hero.jumpBuffer > 0) {
        triggerJump(hero);
      }
    }
    // Exponentially damp squash/stretch back to 1
    const damp = 1 - Math.exp(-14 * dt);
    hero.squashX += (1 - hero.squashX) * damp;
    hero.squashY += (1 - hero.squashY) * damp;
  };

  stepHero(state.fire, input.fireLeft, input.fireRight, input.fireJump, input.fireJumpPressed);
  stepHero(
    state.water,
    input.waterLeft,
    input.waterRight,
    input.waterJump,
    input.waterJumpPressed
  );

  // 4b. Elemental portals teleportation
  for (const portal of state.portals) {
    if (portal.cooldown > 0) portal.cooldown = Math.max(0, portal.cooldown - dt);
    if (portal.cooldown > 0) continue;
    const allowed = portal.allowedHero ?? 'both';
    for (const hero of [state.fire, state.water]) {
      if (allowed !== 'both' && allowed !== hero.kind) continue;
      if (aabbOverlap(hero, portal)) {
        hero.x = portal.targetX;
        hero.y = portal.targetY;
        hero.vx = 0;
        hero.vy = 0;
        hero.squashX = 0.72;
        hero.squashY = 1.32;
        portal.cooldown = 0.85;
        state.events.push('portal');
        break;
      }
    }
  }

  // 5. Collect elemental gems
  for (const gem of state.gems) {
    if (gem.collected) continue;
    const gemBox: RectBox = { x: gem.x - 11, y: gem.y - 11, w: 22, h: 22 };
    const targetHero = gem.kind === 'fire' ? state.fire : state.water;
    if (aabbOverlap(targetHero, gemBox)) {
      gem.collected = true;
      state.events.push('gem');
    }
  }

  // 6. Check elemental hazards (generous 4px inner margin for fair feel)
  for (const haz of state.hazards) {
    const lethalBox: RectBox = { x: haz.x + 4, y: haz.y + 3, w: Math.max(4, haz.w - 8), h: haz.h };
    if (isHazardLethalToHero('fire', haz.kind) && aabbOverlap(state.fire, lethalBox)) {
      state.phase = 'gameover';
      state.deathReason =
        haz.kind === 'water'
          ? 'SharkLava caiu na piscina de Água!'
          : 'SharkLava tocou a Gosma Tóxica!';
      state.events.push('death');
      return state;
    }
    if (isHazardLethalToHero('water', haz.kind) && aabbOverlap(state.water, lethalBox)) {
      state.phase = 'gameover';
      state.deathReason =
        haz.kind === 'lava'
          ? 'BoyGirl caiu na piscina de Lava!'
          : 'BoyGirl tocou a Gosma Tóxica!';
      state.events.push('death');
      return state;
    }
  }

  // 6b. Patrolling elemental slimes
  for (const slime of state.slimes) {
    slime.x += slime.vx * dt;
    slime.phase += dt * 7;
    if (slime.x <= slime.minX) {
      slime.x = slime.minX;
      slime.vx = Math.abs(slime.speed);
    } else if (slime.x + slime.w >= slime.maxX) {
      slime.x = slime.maxX - slime.w;
      slime.vx = -Math.abs(slime.speed);
    }
    const slimeBox: RectBox = {
      x: slime.x + 3,
      y: slime.y + 3,
      w: Math.max(4, slime.w - 6),
      h: Math.max(4, slime.h - 4),
    };
    if (isHazardLethalToHero('fire', slime.kind) && aabbOverlap(state.fire, slimeBox)) {
      state.phase = 'gameover';
      state.deathReason = 'SharkLava foi atingido por um Slime Elemental!';
      state.events.push('death');
      return state;
    }
    if (isHazardLethalToHero('water', slime.kind) && aabbOverlap(state.water, slimeBox)) {
      state.phase = 'gameover';
      state.deathReason = 'BoyGirl foi atingido por um Slime Elemental!';
      state.events.push('death');
      return state;
    }
  }

  // 7. Check cooperative dual doors
  const fireDoor = state.doors.find((d) => d.kind === 'fire');
  const waterDoor = state.doors.find((d) => d.kind === 'water');
  state.fire.inDoor = Boolean(fireDoor && aabbOverlap(state.fire, fireDoor) && state.fire.onGround);
  state.water.inDoor = Boolean(
    waterDoor && aabbOverlap(state.water, waterDoor) && state.water.onGround
  );

  if (state.fire.inDoor && state.water.inDoor) {
    state.phase = 'victory';
    state.events.push('victory');
  }

  return state;
}
