import type { QuimeAvatarConfig, QuimeNpcMemorySave } from '../../../core/types/vault';
import { generateCityDialogue, summarizeNpcMemories } from '../../../services/gemmaCityAi';

export type QuimeFacing = 'up' | 'down' | 'left' | 'right';

export interface QuimeWaypoint {
  x: number;
  y: number;
  label: string;
}

export interface QuimeNpcConfig {
  id: string;
  name: string;
  role: string;
  personality: string;
  nearbyGame: string;
  avatar: Pick<
    QuimeAvatarConfig,
    'skinTone' | 'hairStyle' | 'hairColor' | 'shirtColor' | 'pantsColor' | 'accentColor'
  >;
  homeX: number;
  homeY: number;
  waypoints: QuimeWaypoint[];
}

export interface QuimeChatBubble {
  text: string;
  source: 'gemma' | 'offline';
  remainingMs: number;
  speakerName: string;
}

export interface QuimeNpcRuntime {
  config: QuimeNpcConfig;
  x: number;
  y: number;
  facing: QuimeFacing;
  walkStep: 0 | 1;
  walkAnimMs: number;
  waypointIndex: number;
  pauseRemainingMs: number;
  shortMemories: string[];
  longSummary: string;
  affinity: number;
  bubble: QuimeChatBubble | null;
  interactionCooldownMs: number;
  nearbyPlayer: boolean;
  nearbyNpcIds: string[];
}

export interface TalkToNpcResult {
  npc: QuimeNpcRuntime;
  reply: string;
  source: 'gemma' | 'offline';
  model?: string;
}

const NPC_MOVE_SPEED_TILES_PER_SEC = 1.65;
const WAYPOINT_PAUSE_MS = 1800;
const BUBBLE_DURATION_MS = 4500;
const NPC_INTERACTION_COOLDOWN_MS = 25_000;
const MAX_SHORT_MEMORIES = 6;
const PROXIMITY_RADIUS_TILES = 3.0;
const NPC_CHAT_RADIUS_TILES = 2.5;

export const QUIME_NPCS: QuimeNpcConfig[] = [
  {
    id: 'prof_carvalho',
    name: 'Prof. Carvalho',
    role: 'Pesquisador de Kanto',
    personality: 'Curioso, gentil, apaixonado por ecossistemas de criaturas e sempre anotando descobertas.',
    nearbyGame: 'Centro Poké & Bosque de Quimê',
    avatar: {
      skinTone: '#F4C29F',
      hairStyle: 'spiky',
      hairColor: '#94A3B8',
      shirtColor: '#F8FAFC',
      pantsColor: '#334155',
      accentColor: '#EF4444',
    },
    homeX: 21,
    homeY: 16,
    waypoints: [
      { x: 21, y: 16, label: 'Centro Poké' },
      { x: 24, y: 16, label: 'Praça Central' },
      { x: 25, y: 24, label: 'Saída Sul da Praça' },
      { x: 11, y: 25, label: 'Entrada do Bosque' },
    ],
  },
  {
    id: 'chef_chica',
    name: 'Chef Chica',
    role: 'Pizzaiola da PHP Extreme',
    personality: 'Energética, acolhedora, obcecada por massa crocante e acostumada com turnos agitados até as 6AM.',
    nearbyGame: 'Pizzaria PHP Extreme',
    avatar: {
      skinTone: '#E8A97C',
      hairStyle: 'ponytail',
      hairColor: '#FACC15',
      shirtColor: '#FEF08A',
      pantsColor: '#7E22CE',
      accentColor: '#EC4899',
    },
    homeX: 22,
    homeY: 9,
    waypoints: [
      { x: 22, y: 9, label: 'Pizzaria PHP Extreme' },
      { x: 25, y: 9, label: 'Alameda Norte' },
      { x: 25, y: 15, label: 'Praça Central' },
      { x: 21, y: 15, label: 'Centro Poké' },
    ],
  },
  {
    id: 'mestre_kaio',
    name: 'Mestre Kaio',
    role: 'Estrategista de Xadrez & Arkanyamon',
    personality: 'Calmo, analítico, fala por metáforas táticas e admira jogadas criativas.',
    nearbyGame: 'Pavilhão de Xadrez & Guilda Arkanyamon',
    avatar: {
      skinTone: '#D69E76',
      hairStyle: 'bob',
      hairColor: '#1E293B',
      shirtColor: '#334155',
      pantsColor: '#0F172A',
      accentColor: '#38BDF8',
    },
    homeX: 7,
    homeY: 16,
    waypoints: [
      { x: 7, y: 16, label: 'Pavilhão de Xadrez' },
      { x: 11, y: 16, label: 'Bairro Oeste' },
      { x: 11, y: 9, label: 'Guilda Arkanyamon' },
      { x: 18, y: 16, label: 'Entrada da Praça' },
    ],
  },
  {
    id: 'dj_mel',
    name: 'DJ Mel',
    role: 'Musicista do Clube FNF & Conto de Baixo',
    personality: 'Vibrante, rítmica, transforma qualquer conversa em groove e adora desafios musicais.',
    nearbyGame: 'Clube FNF Slá & Ruínas Conto de Baixo',
    avatar: {
      skinTone: '#8D5524',
      hairStyle: 'long',
      hairColor: '#EC4899',
      shirtColor: '#DB2777',
      pantsColor: '#1E1B4B',
      accentColor: '#22D3EE',
    },
    homeX: 36,
    homeY: 9,
    waypoints: [
      { x: 36, y: 9, label: 'Clube FNF Slá' },
      { x: 44, y: 9, label: 'Ruínas Conto de Baixo' },
      { x: 34, y: 9, label: 'Avenida Leste' },
      { x: 34, y: 16, label: 'Borda da Praça' },
    ],
  },
  {
    id: 'guarda_ze',
    name: 'Guarda Zé',
    role: 'Inspetor da Portaria Três Batidinhas',
    personality: 'Vigilante, bem-humorado à moda antiga, desconfia de doppelgängers mas protege os moradores.',
    nearbyGame: 'Portaria Três Batidinhas',
    avatar: {
      skinTone: '#E0AC69',
      hairStyle: 'cap',
      hairColor: '#0F766E',
      shirtColor: '#0F766E',
      pantsColor: '#1E293B',
      accentColor: '#14B8A6',
    },
    homeX: 29,
    homeY: 9,
    waypoints: [
      { x: 29, y: 9, label: 'Portaria Três Batidinhas' },
      { x: 26, y: 9, label: 'Esquina Norte' },
      { x: 26, y: 15, label: 'Ronda da Praça' },
      { x: 30, y: 16, label: 'Loja & Box' },
    ],
  },
  {
    id: 'luna_pixel',
    name: 'Luna Pixel',
    role: 'Artista do Estúdio Visual',
    personality: 'Sonhadora, expressiva, enxerga paletas de cores e pixel art em cada esquina da cidade.',
    nearbyGame: 'Estúdio Visual & Galeria Alzheimer',
    avatar: {
      skinTone: '#F9D3B4',
      hairStyle: 'long',
      hairColor: '#6D28D9',
      shirtColor: '#EC4899',
      pantsColor: '#1E1B4B',
      accentColor: '#F472B6',
    },
    homeX: 26,
    homeY: 16,
    waypoints: [
      { x: 26, y: 16, label: 'Estúdio Visual' },
      { x: 24, y: 20, label: 'Fonte da Praça' },
      { x: 18, y: 17, label: 'Alameda Oeste' },
      { x: 8, y: 24, label: 'Casa Alzheimer' },
    ],
  },
];

export function createInitialNpcStates(
  savedMemories?: Record<string, QuimeNpcMemorySave>
): QuimeNpcRuntime[] {
  return QUIME_NPCS.map((config, idx) => {
    const saved = savedMemories?.[config.id];
    return {
      config,
      x: config.homeX,
      y: config.homeY,
      facing: 'down',
      walkStep: 0,
      walkAnimMs: 0,
      waypointIndex: config.waypoints.length > 1 ? 1 : 0,
      pauseRemainingMs: 600 + idx * 350,
      shortMemories: saved?.shortMemories ? [...saved.shortMemories] : [],
      longSummary:
        saved?.longSummary ??
        `${config.name} atua como ${config.role} nas redondezas de ${config.nearbyGame}.`,
      affinity: saved?.affinity ?? 10,
      bubble: null,
      interactionCooldownMs: 4000 + idx * 2000,
      nearbyPlayer: false,
      nearbyNpcIds: [],
    };
  });
}

function distanceBetween(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.hypot(dx, dy);
}

function appendMemoryEntry(memories: string[], entry: string): string[] {
  const next = [...memories, entry];
  if (next.length <= MAX_SHORT_MEMORIES) {
    return next;
  }
  return next.slice(next.length - MAX_SHORT_MEMORIES);
}

function computeFacingFromDelta(dx: number, dy: number, fallback: QuimeFacing): QuimeFacing {
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'right' : 'left';
  }
  return dy > 0 ? 'down' : 'up';
}

function advanceNpcAlongSchedule(
  npc: QuimeNpcRuntime,
  isWalkableFn: (x: number, y: number) => boolean,
  dtMs: number
): QuimeNpcRuntime {
  const waypoints = npc.config.waypoints;
  if (waypoints.length === 0) return npc;

  if (npc.pauseRemainingMs > 0) {
    return {
      ...npc,
      pauseRemainingMs: Math.max(0, npc.pauseRemainingMs - dtMs),
      walkStep: 0,
    };
  }

  const target = waypoints[npc.waypointIndex % waypoints.length];
  const dx = target.x - npc.x;
  const dy = target.y - npc.y;
  const dist = Math.hypot(dx, dy);
  const maxStep = (NPC_MOVE_SPEED_TILES_PER_SEC * dtMs) / 1000;

  if (dist <= maxStep || dist < 0.05) {
    return {
      ...npc,
      x: target.x,
      y: target.y,
      waypointIndex: (npc.waypointIndex + 1) % waypoints.length,
      pauseRemainingMs: WAYPOINT_PAUSE_MS,
      walkStep: 0,
    };
  }

  // Axis-aligned movement (prefers horizontal first, then vertical) for crisp grid navigation
  let stepX = 0;
  let stepY = 0;
  if (Math.abs(dx) > 0.05) {
    stepX = Math.sign(dx) * Math.min(maxStep, Math.abs(dx));
  } else {
    stepY = Math.sign(dy) * Math.min(maxStep, Math.abs(dy));
  }

  const candidateX = npc.x + stepX;
  const candidateY = npc.y + stepY;
  const checkTileX = Math.round(candidateX + (stepX > 0 ? 0.35 : stepX < 0 ? -0.35 : 0));
  const checkTileY = Math.round(candidateY + (stepY > 0 ? 0.35 : stepY < 0 ? -0.35 : 0));

  if (!isWalkableFn(checkTileX, checkTileY)) {
    // Try alternate axis if blocked, otherwise skip to next waypoint
    if (stepX !== 0 && Math.abs(dy) > 0.05) {
      const altY = npc.y + Math.sign(dy) * Math.min(maxStep, Math.abs(dy));
      if (isWalkableFn(Math.round(npc.x), Math.round(altY))) {
        const nextAnimMs = npc.walkAnimMs + dtMs;
        return {
          ...npc,
          y: altY,
          facing: computeFacingFromDelta(0, dy, npc.facing),
          walkAnimMs: nextAnimMs,
          walkStep: Math.floor(nextAnimMs / 220) % 2 === 0 ? 0 : 1,
        };
      }
    }
    return {
      ...npc,
      waypointIndex: (npc.waypointIndex + 1) % waypoints.length,
      pauseRemainingMs: 600,
      walkStep: 0,
    };
  }

  const nextAnimMs = npc.walkAnimMs + dtMs;
  return {
    ...npc,
    x: candidateX,
    y: candidateY,
    facing: computeFacingFromDelta(stepX, stepY, npc.facing),
    walkAnimMs: nextAnimMs,
    walkStep: Math.floor(nextAnimMs / 220) % 2 === 0 ? 0 : 1,
  };
}

function triggerAutonomousNpcBanter(
  initiator: QuimeNpcRuntime,
  partner: QuimeNpcRuntime,
  onAsyncUpdate?: (npcId: string, patch: Partial<QuimeNpcRuntime>) => void
): void {
  const currentWaypoint = initiator.config.waypoints[initiator.waypointIndex];
  const locationLabel = currentWaypoint?.label ?? 'Praça Central de Quimê';

  void generateCityDialogue({
    npcName: initiator.config.name,
    npcRole: initiator.config.role,
    personality: initiator.config.personality,
    locationLabel,
    shortMemories: initiator.shortMemories,
    longSummary: initiator.longSummary,
    partnerName: partner.config.name,
    nearbyGame: initiator.config.nearbyGame,
  }).then((result) => {
    const bubble: QuimeChatBubble = {
      text: result.text,
      source: result.source,
      remainingMs: BUBBLE_DURATION_MS,
      speakerName: initiator.config.name,
    };

    const initiatorMem = `Conversou com ${partner.config.name} em ${locationLabel}: "${result.text}"`;
    const partnerMem = `Ouviu ${initiator.config.name} dizer em ${locationLabel}: "${result.text}"`;

    if (onAsyncUpdate) {
      onAsyncUpdate(initiator.config.id, {
        bubble,
        shortMemories: appendMemoryEntry(initiator.shortMemories, initiatorMem),
      });
      onAsyncUpdate(partner.config.id, {
        shortMemories: appendMemoryEntry(partner.shortMemories, partnerMem),
      });
    } else {
      initiator.bubble = bubble;
      initiator.shortMemories = appendMemoryEntry(initiator.shortMemories, initiatorMem);
      partner.shortMemories = appendMemoryEntry(partner.shortMemories, partnerMem);
    }
  });
}

export function stepNpcsTick(
  npcs: QuimeNpcRuntime[],
  playerPos: { x: number; y: number },
  isWalkableFn: (x: number, y: number) => boolean,
  dtMs: number,
  onAsyncUpdate?: (npcId: string, patch: Partial<QuimeNpcRuntime>) => void
): QuimeNpcRuntime[] {
  const clampedDt = Math.max(0, Math.min(dtMs, 250));

  // 1. Advance movement, bubble timers, and cooldowns
  const moved = npcs.map((npc) => {
    const stepped = advanceNpcAlongSchedule(npc, isWalkableFn, clampedDt);
    const nextCooldown = Math.max(0, stepped.interactionCooldownMs - clampedDt);

    let nextBubble = stepped.bubble;
    if (nextBubble) {
      const remaining = nextBubble.remainingMs - clampedDt;
      nextBubble = remaining > 0 ? { ...nextBubble, remainingMs: remaining } : null;
    }

    const nearbyPlayer =
      distanceBetween(stepped.x, stepped.y, playerPos.x, playerPos.y) <= PROXIMITY_RADIUS_TILES;

    return {
      ...stepped,
      interactionCooldownMs: nextCooldown,
      bubble: nextBubble,
      nearbyPlayer,
      nearbyNpcIds: [] as string[],
    };
  });

  // 2. Proximity perception & autonomous NPC-NPC interaction
  for (let i = 0; i < moved.length; i++) {
    for (let j = i + 1; j < moved.length; j++) {
      const a = moved[i];
      const b = moved[j];
      const dist = distanceBetween(a.x, a.y, b.x, b.y);

      if (dist <= PROXIMITY_RADIUS_TILES) {
        a.nearbyNpcIds.push(b.config.id);
        b.nearbyNpcIds.push(a.config.id);
      }

      if (
        dist <= NPC_CHAT_RADIUS_TILES &&
        a.interactionCooldownMs <= 0 &&
        b.interactionCooldownMs <= 0
      ) {
        a.interactionCooldownMs = NPC_INTERACTION_COOLDOWN_MS;
        b.interactionCooldownMs = NPC_INTERACTION_COOLDOWN_MS;
        a.pauseRemainingMs = Math.max(a.pauseRemainingMs, 2200);
        b.pauseRemainingMs = Math.max(b.pauseRemainingMs, 2200);
        a.facing = computeFacingFromDelta(b.x - a.x, b.y - a.y, a.facing);
        b.facing = computeFacingFromDelta(a.x - b.x, a.y - b.y, b.facing);

        triggerAutonomousNpcBanter(a, b, onAsyncUpdate);
      }
    }
  }

  return moved;
}

export async function talkToNpc(
  npc: QuimeNpcRuntime,
  playerName: string,
  playerMessage: string,
  locationLabel: string,
  dayPhase: 'manha' | 'tarde' | 'noite' = 'manha',
  conversationHistory?: Array<{ role: 'user' | 'model'; text: string }>
): Promise<TalkToNpcResult> {
  const cleanMessage = playerMessage.trim() || 'Olá!';

  const dialogue = await generateCityDialogue({
    npcName: npc.config.name,
    npcRole: npc.config.role,
    personality: npc.config.personality,
    locationLabel,
    shortMemories: npc.shortMemories,
    longSummary: npc.longSummary,
    playerMessage: `${playerName} disse: ${cleanMessage}`,
    nearbyGame: npc.config.nearbyGame,
    dayPhase,
    priority: 'player',
    conversationHistory,
  });

  const memoryLine = `${playerName} falou em ${locationLabel}: "${cleanMessage}" -> Respondi: "${dialogue.text}"`;
  let nextMemories = [...npc.shortMemories, memoryLine];
  let nextLongSummary = npc.longSummary;

  if (nextMemories.length > MAX_SHORT_MEMORIES) {
    const overflowCount = nextMemories.length - MAX_SHORT_MEMORIES + 2;
    const toCompress = nextMemories.slice(0, overflowCount);
    nextMemories = nextMemories.slice(overflowCount);
    nextLongSummary = await summarizeNpcMemories(
      npc.config.name,
      toCompress,
      npc.longSummary
    );
  }

  const nextAffinity = Math.min(100, npc.affinity + (dialogue.source === 'gemma' ? 4 : 3));

  const updatedNpc: QuimeNpcRuntime = {
    ...npc,
    shortMemories: nextMemories,
    longSummary: nextLongSummary,
    affinity: nextAffinity,
    pauseRemainingMs: Math.max(npc.pauseRemainingMs, 3000),
    bubble: {
      text: dialogue.text,
      source: dialogue.source,
      remainingMs: BUBBLE_DURATION_MS,
      speakerName: npc.config.name,
    },
  };

  return {
    npc: updatedNpc,
    reply: dialogue.text,
    source: dialogue.source,
    model: dialogue.model,
  };
}
