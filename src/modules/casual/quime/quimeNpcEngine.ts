import type {
  CharacterQuimePokemonSlot,
  QuimeAvatarConfig,
  QuimeFavoriteLocation,
  QuimeNpcMemorySave,
  VaultNote,
} from '../../../core/types/vault';
import {
  buildStrictCharacterContext,
  generateCityDialogue,
  summarizeNpcMemories,
} from '../../../services/gemmaCityAi';
import { getPokemonSpeciesById } from '../../../shared/utils/quimePokemonCatalog';
import { deriveQuimeAppearanceFromNote } from '../../literario/modes/worldbuilding/tabs/CharacterQuimeSection';
import {
  getFavoriteLocationWaypoints,
  getLocationLabelAt,
  isQuimeTileWalkable,
  type QuimeInteriorId,
} from './quimeMapData';
import { isInteriorTileWalkable, QUIME_INTERIORS } from './quimeInteriors';

export interface TrailStep {
  x: number;
  y: number;
  dir: 'up' | 'down' | 'left' | 'right';
}

export interface QuimeNpcRuntime {
  id: string;
  noteId: string;
  universeId: string;
  name: string;
  role: string;
  personality: string;
  strictCharacterContext: string;
  portraitUrl?: string;
  avatar: Omit<QuimeAvatarConfig, 'trainerName'>;
  locationScope: 'overworld' | QuimeInteriorId;
  favoriteLocation: QuimeFavoriteLocation;
  x: number;
  y: number;
  facing: 'up' | 'down' | 'left' | 'right';
  walkStep: 0 | 1;
  waypoints: Array<{ x: number; y: number }>;
  waypointIdx: number;
  pauseRemainingMs: number;
  walkAnimMs: number;
  bubbleText: string;
  bubbleExpiresAt: number;
  bubbleSource: 'gemma' | 'offline';
  interactionCooldownMs: number;
  shortMemories: string[];
  longSummary: string;
  affinity: number;
  pokemonTeam: CharacterQuimePokemonSlot[];
  podeBatalhar: boolean;
  followerSpeciesId: string | null;
  followerDexNumber: number | null;
  trail: TrailStep[];
}

export const PROXIMITY_RADIUS_TILES = 3.0;
const NPC_CHAT_RADIUS_TILES = 2.5;
const NPC_MOVE_SPEED_TILES_PER_SEC = 1.45;
const WAYPOINT_PAUSE_MS = 2100;
const BUBBLE_DURATION_MS = 4500;
const NPC_INTERACTION_COOLDOWN_MS = 28_000;
const MAX_SHORT_MEMORIES = 6;

const INTERIOR_LOCATIONS = new Set<string>([
  'casa_repouso',
  'fnaf1',
  'fogo_agua',
  'vizinho',
  'arkanyamon',
  'snake',
  'dino',
  'campo_minado',
  'poke_center',
  'avatar_studio',
  'poke_mart',
]);

function resolveScope(loc: QuimeFavoriteLocation): 'overworld' | QuimeInteriorId {
  if (INTERIOR_LOCATIONS.has(loc)) return loc as QuimeInteriorId;
  return 'overworld';
}

function getWaypointsForScope(
  scope: 'overworld' | QuimeInteriorId,
  loc: QuimeFavoriteLocation
): Array<{ x: number; y: number }> {
  if (scope === 'overworld') {
    return getFavoriteLocationWaypoints(loc);
  }
  const interior = QUIME_INTERIORS[scope];
  return interior?.npcWaypoints ?? [{ x: 6, y: 6 }];
}

/**
 * Constrói habitantes de Quimê 100% a partir das Fichas de Personagem (Literário)
 * marcadas com `characterProfile.quime.ativoEmQuime === true`.
 */
export function createOcNpcStates(
  characterNotes: VaultNote[],
  savedMemories: Record<string, QuimeNpcMemorySave> = {},
  options?: { universeId?: string; includeAllSpaces?: boolean }
): QuimeNpcRuntime[] {
  const activeSheets = characterNotes.filter((note) => {
    if (note.type !== 'personagem') return false;
    if (!note.characterProfile?.quime?.ativoEmQuime) return false;
    if (!options?.includeAllSpaces && options?.universeId && note.universeId !== options.universeId) {
      return false;
    }
    return true;
  });

  return activeSheets.map((note, idx) => {
    const profile = note.characterProfile ?? {};
    const q = profile.quime ?? {};
    const favoriteLocation: QuimeFavoriteLocation = q.localFavorito ?? 'praca_central';
    const scope = resolveScope(favoriteLocation);
    const waypoints = getWaypointsForScope(scope, favoriteLocation);
    const startWp = waypoints[idx % waypoints.length] ?? { x: 40, y: 26 };

    const team = (q.pokemonTeam ?? []).slice(0, 6);
    const podeBatalhar = (q.podeBatalhar ?? team.length > 0) && team.length > 0;

    let followerIdx: number | null = null;
    if (q.followerIndex === null) {
      followerIdx = null;
    } else if (typeof q.followerIndex === 'number' && q.followerIndex >= 0 && q.followerIndex < team.length) {
      followerIdx = q.followerIndex;
    } else if (team.length > 0) {
      followerIdx = 0;
    }

    const followerSlot = followerIdx !== null ? team[followerIdx] : undefined;
    const followerSp = followerSlot ? getPokemonSpeciesById(followerSlot.speciesId) : undefined;

    const saved = savedMemories[note.id];
    const primaryVisual = profile.visualLinks?.find((v) => v.isPrimary)?.imageUrl;
    const portraitUrl = note.customAvatarUrl || primaryVisual || note.coverImage;

    const spawnX = startWp.x;
    const spawnY = startWp.y;

    return {
      id: note.id,
      noteId: note.id,
      universeId: note.universeId,
      name: (profile.fullName?.trim() || note.title.trim() || 'Personagem').slice(0, 32),
      role: (note.properties?.papel || profile.occupation || '').trim(),
      personality: (profile.personality || '').trim(),
      strictCharacterContext: buildStrictCharacterContext(note),
      portraitUrl,
      avatar: q.aparenciaQuime ?? deriveQuimeAppearanceFromNote(note),
      locationScope: scope,
      favoriteLocation,
      x: spawnX,
      y: spawnY,
      facing: 'down',
      walkStep: 0,
      waypoints,
      waypointIdx: (idx + 1) % waypoints.length,
      pauseRemainingMs: 800 + idx * 450,
      walkAnimMs: 0,
      bubbleText: '',
      bubbleExpiresAt: 0,
      bubbleSource: 'offline',
      interactionCooldownMs: 6000 + idx * 2500,
      shortMemories: saved?.shortMemories ?? [],
      longSummary: saved?.longSummary ?? '',
      affinity: saved?.affinity ?? 10,
      pokemonTeam: team,
      podeBatalhar,
      followerSpeciesId: followerSp?.id ?? null,
      followerDexNumber: followerSp?.dexNumber ?? null,
      trail: [{ x: spawnX, y: Math.max(1, spawnY - 1), dir: 'down' }],
    };
  });
}

export function serializeNpcMemories(
  npcs: QuimeNpcRuntime[]
): Record<string, QuimeNpcMemorySave> {
  const out: Record<string, QuimeNpcMemorySave> = {};
  for (const n of npcs) {
    out[n.id] = {
      npcId: n.id,
      shortMemories: n.shortMemories.slice(-MAX_SHORT_MEMORIES),
      longSummary: n.longSummary,
      affinity: n.affinity,
    };
  }
  return out;
}

export function findNearestNpc(
  npcs: QuimeNpcRuntime[],
  playerX: number,
  playerY: number,
  currentScope: 'overworld' | QuimeInteriorId,
  maxRadius = PROXIMITY_RADIUS_TILES
): QuimeNpcRuntime | null {
  let best: QuimeNpcRuntime | null = null;
  let bestDist = maxRadius;
  for (const npc of npcs) {
    if (npc.locationScope !== currentScope) continue;
    const d = Math.hypot(npc.x - playerX, npc.y - playerY);
    if (d <= bestDist) {
      bestDist = d;
      best = npc;
    }
  }
  return best;
}

function getFacingBetween(ax: number, ay: number, bx: number, by: number): 'up' | 'down' | 'left' | 'right' {
  const dx = bx - ax;
  const dy = by - ay;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

function isNpcTileFree(scope: 'overworld' | QuimeInteriorId, x: number, y: number): boolean {
  if (scope === 'overworld') {
    return isQuimeTileWalkable(x, y);
  }
  const interior = QUIME_INTERIORS[scope];
  return interior ? isInteriorTileWalkable(interior, x, y) : false;
}

export function stepNpcsTick(
  npcs: QuimeNpcRuntime[],
  dtMs: number,
  nowMs: number,
  playerX: number,
  playerY: number,
  currentScope: 'overworld' | QuimeInteriorId,
  activeDialogueNpcId: string | null,
  onAsyncUpdate: (npcId: string, patch: Partial<QuimeNpcRuntime>) => void
): QuimeNpcRuntime[] {
  const next = npcs.map((npc) => {
    const updated: QuimeNpcRuntime = { ...npc };

    if (updated.bubbleText && nowMs > updated.bubbleExpiresAt) {
      updated.bubbleText = '';
    }
    if (updated.interactionCooldownMs > 0) {
      updated.interactionCooldownMs = Math.max(0, updated.interactionCooldownMs - dtMs);
    }

    // Only simulate movement for NPCs in the active scene
    if (updated.locationScope !== currentScope) {
      return updated;
    }

    if (updated.id === activeDialogueNpcId) {
      updated.facing = getFacingBetween(updated.x, updated.y, playerX, playerY);
      return updated;
    }

    if (updated.pauseRemainingMs > 0) {
      updated.pauseRemainingMs = Math.max(0, updated.pauseRemainingMs - dtMs);
      return updated;
    }

    const target = updated.waypoints[updated.waypointIdx];
    if (!target) return updated;

    const dx = target.x - updated.x;
    const dy = target.y - updated.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 0.12) {
      updated.x = target.x;
      updated.y = target.y;
      updated.waypointIdx = (updated.waypointIdx + 1) % updated.waypoints.length;
      updated.pauseRemainingMs = WAYPOINT_PAUSE_MS;
      return updated;
    }

    const step = (NPC_MOVE_SPEED_TILES_PER_SEC * dtMs) / 1000;
    const nx = updated.x + (dx / dist) * Math.min(step, dist);
    const ny = updated.y + (dy / dist) * Math.min(step, dist);

    const tileX = Math.round(nx);
    const tileY = Math.round(ny);
    const playerDist = Math.hypot(nx - playerX, ny - playerY);

    if (playerDist < 0.9 || !isNpcTileFree(updated.locationScope, tileX, tileY)) {
      updated.pauseRemainingMs = 700;
      return updated;
    }

    const prevTileX = Math.round(updated.x);
    const prevTileY = Math.round(updated.y);
    updated.facing = getFacingBetween(updated.x, updated.y, nx, ny);
    updated.x = nx;
    updated.y = ny;

    if (tileX !== prevTileX || tileY !== prevTileY) {
      const nextTrail = [{ x: prevTileX, y: prevTileY, dir: updated.facing }, ...updated.trail].slice(0, 6);
      updated.trail = nextTrail;
    }

    updated.walkAnimMs += dtMs;
    if (updated.walkAnimMs >= 240) {
      updated.walkAnimMs = 0;
      updated.walkStep = updated.walkStep === 0 ? 1 : 0;
    }

    return updated;
  });

  // Autonomous OC-to-OC banter within the same scene
  for (let i = 0; i < next.length; i++) {
    const a = next[i];
    if (a.locationScope !== currentScope) continue;
    if (a.id === activeDialogueNpcId || a.interactionCooldownMs > 0) continue;

    for (let j = i + 1; j < next.length; j++) {
      const b = next[j];
      if (b.locationScope !== currentScope) continue;
      if (b.id === activeDialogueNpcId || b.interactionCooldownMs > 0) continue;

      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d <= NPC_CHAT_RADIUS_TILES) {
        a.facing = getFacingBetween(a.x, a.y, b.x, b.y);
        b.facing = getFacingBetween(b.x, b.y, a.x, a.y);
        a.pauseRemainingMs = 2400;
        b.pauseRemainingMs = 2400;
        a.interactionCooldownMs = NPC_INTERACTION_COOLDOWN_MS;
        b.interactionCooldownMs = NPC_INTERACTION_COOLDOWN_MS;
        void triggerAutonomousNpcBanter(a, b, onAsyncUpdate);
        break;
      }
    }
  }

  return next;
}

async function triggerAutonomousNpcBanter(
  speaker: QuimeNpcRuntime,
  partner: QuimeNpcRuntime,
  onAsyncUpdate: (npcId: string, patch: Partial<QuimeNpcRuntime>) => void
): Promise<void> {
  const loc =
    speaker.locationScope === 'overworld'
      ? getLocationLabelAt(Math.round(speaker.x), Math.round(speaker.y))
      : QUIME_INTERIORS[speaker.locationScope]?.name ?? 'Quimê';

  const result = await generateCityDialogue({
    npcName: speaker.name,
    npcRole: speaker.role,
    personality: speaker.personality,
    strictCharacterContext: speaker.strictCharacterContext,
    locationLabel: loc,
    shortMemories: speaker.shortMemories,
    longSummary: speaker.longSummary,
    partnerName: partner.name,
    priority: 'autonomous',
  });

  const now = Date.now();
  const memoryLine = `Cumprimentou ${partner.name} em ${loc}.`;
  onAsyncUpdate(speaker.id, {
    bubbleText: result.text,
    bubbleExpiresAt: now + BUBBLE_DURATION_MS,
    bubbleSource: result.source,
    shortMemories: [...speaker.shortMemories, memoryLine].slice(-MAX_SHORT_MEMORIES),
  });
}

export async function talkToNpc(
  npc: QuimeNpcRuntime,
  playerMessage: string,
  conversationHistory: Array<{ role: 'user' | 'model'; text: string }>,
  onStreamChunk?: (accumulatedText: string) => void
): Promise<{
  reply: string;
  source: 'gemma' | 'offline';
  model?: string;
  updatedNpcPatch: Partial<QuimeNpcRuntime>;
}> {
  const loc =
    npc.locationScope === 'overworld'
      ? getLocationLabelAt(Math.round(npc.x), Math.round(npc.y))
      : QUIME_INTERIORS[npc.locationScope]?.name ?? 'Quimê';

  const result = await generateCityDialogue({
    npcName: npc.name,
    npcRole: npc.role,
    personality: npc.personality,
    strictCharacterContext: npc.strictCharacterContext,
    locationLabel: loc,
    shortMemories: npc.shortMemories,
    longSummary: npc.longSummary,
    playerMessage,
    priority: 'player',
    conversationHistory: conversationHistory.slice(-4),
    onStreamChunk,
  });

  const newShort = [
    ...npc.shortMemories,
    `Jogador: "${playerMessage.slice(0, 60)}" -> Respondeu: "${result.text.slice(0, 80)}"`,
  ];

  let nextShort = newShort;
  let nextSummary = npc.longSummary;

  if (newShort.length > MAX_SHORT_MEMORIES) {
    const overflow = newShort.slice(0, newShort.length - MAX_SHORT_MEMORIES);
    nextShort = newShort.slice(-MAX_SHORT_MEMORIES);
    nextSummary = await summarizeNpcMemories(npc.name, overflow, npc.longSummary);
  }

  return {
    reply: result.text,
    source: result.source,
    model: result.model,
    updatedNpcPatch: {
      bubbleText: result.text,
      bubbleExpiresAt: Date.now() + BUBBLE_DURATION_MS,
      bubbleSource: result.source,
      shortMemories: nextShort,
      longSummary: nextSummary,
      affinity: Math.min(100, npc.affinity + 2),
    },
  };
}
