import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Coins,
  Compass,
  Globe,
  LogOut,
  MessageSquare,
  Plane,
  Send,
  Shield,
  Sparkles,
  Sun,
  Swords,
  Ticket,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type {
  CasualGameId,
  CasualWorkspaceData,
  QuimeAvatarConfig,
  QuimeEconomyState,
  QuimePocketMonsterSave,
  QuimePocketSave,
  QuimeSaveData,
  VaultNote,
} from '../../../core/types/vault';
import { KANTO_151 } from '../../../core/data/kanto151';
import {
  createInitialQuimePocketSave,
  createPocketMonster,
  healAllPartyAtCenter,
} from '../../../shared/utils/pokeredEngine';
import { getPokemonSpeciesById } from '../../../shared/utils/quimePokemonCatalog';
import {
  QUIME_GROUND_ITEMS,
  QUIME_MAP_HEIGHT,
  QUIME_MAP_WIDTH,
  QUIME_SPAWN,
  QUIME_TELEPORT_SPOTS,
  QUIME_TRAINERS,
  getBuildingAtDoor,
  getLegendaryShrineNear,
  getLocationLabelAt,
  getServiceAtPos,
  getTrainerInSight,
  getWildZoneAt,
  getWorldEncounterNear,
  isQuimeTileWalkable,
  type QuimeInteriorId,
  type QuimeWorldEncounter,
} from './quimeMapData';
import {
  QUIME_INTERIORS,
  getInteriorStationNear,
  isInteriorExitTile,
  isInteriorTileWalkable,
} from './quimeInteriors';
import {
  createOcNpcStates,
  findNearestNpc,
  serializeNpcMemories,
  stepNpcsTick,
  talkToNpc,
  type QuimeNpcRuntime,
  type TrailStep,
} from './quimeNpcEngine';
import { DEFAULT_QUIME_AVATAR, QuimeAvatarSvg } from './QuimeAvatarSvg';
import { QuimeAvatarCustomizerModal } from './QuimeAvatarCustomizerModal';
import { QuimePokeMenuModal } from './QuimePokeMenuModal';
import { QuimePokeBattleModal, type ActiveBattleEncounter } from './QuimePokeBattleModal';
import { QuimeWorldRenderer, type QuimeDayPhase, type RemoteQuimePeer } from './QuimeWorldRenderer';
import { QuimePhpExtremeFreeRoam } from './QuimePhpExtremeFreeRoam';
import { QuimeArcadeShopModal } from './QuimeArcadeShopModal';
import { QuimePizzeriaShopModal } from './QuimePizzeriaShopModal';
import { QuimePvpBattleModal } from './QuimePvpBattleModal';
import {
  SoulBattleGamePanel,
  type SoulEnemyInput,
  type SoulHeroInput,
} from '../modes/games/SoulBattleGame';
import { FnfGamePanel } from '../modes/games/FnfGame';
import type { QuimeLegendaryShrine, QuimeTrainerDef } from './quimeMapData';
import {
  createP2pRoomCode,
  P2pSessionRoom,
} from '../../../services/p2pSessionService';
import { auth } from '../../../services/firebaseClient';
import { publishLocalQuimeInvite, sendGameInvite } from '../../../services/chatService';
import {
  applyQuimeEconomyUpdate,
  ensureQuimeEconomy,
  getActiveQuimeBuffs,
} from '../../../shared/utils/quimeEconomy';
import { PokeballIconSvg } from '../modes/games/KantoSpriteRenderer';
import { casualSfx } from '../../../shared/utils/casualAudio';

export interface QuimeGameLaunchContext {
  worldEncounter?: QuimeWorldEncounter;
}

interface QuimeWorldViewProps {
  data: CasualWorkspaceData;
  onUpdateCasual: (patch: Partial<CasualWorkspaceData>) => void;
  onEnterGame: (gameId: CasualGameId, ctx?: QuimeGameLaunchContext) => void;
  onNotify: (msg: string) => void;
  highlightTarget?: { id: string; ts: number } | null;
  onClearHighlight?: () => void;
  pendingQuimeRoom?: { roomId: string; isHost: boolean } | null;
  onConsumePendingQuimeRoom?: () => void;
  allCharacterNotes?: VaultNote[];
  activeUniverseId?: string;
  onOpenCharacters?: () => void;
}

const STARTERS = ['bulbasaur', 'charmander', 'squirtle', 'pikachu'] as const;
const SPECIES_BY_ID = new Map(KANTO_151.map((s) => [s.id, s]));
const FOLLOWER_MOODS = [
  { symbol: '♥', text: 'está super feliz andando ao seu lado!' },
  { symbol: '♪', text: 'deu um pulinho animado!' },
  { symbol: '✨', text: 'parece cheio de energia para explorar Quimê!' },
];

export function QuimeWorldView({
  data,
  onUpdateCasual,
  onEnterGame,
  onNotify,
  highlightTarget,
  onClearHighlight,
  pendingQuimeRoom,
  onConsumePendingQuimeRoom,
  allCharacterNotes = [],
  activeUniverseId,
  onOpenCharacters,
}: QuimeWorldViewProps) {
  const savedQuime: QuimeSaveData = useMemo(() => {
    const base = data.quime;
    const rawX = base?.playerX ?? QUIME_SPAWN.x;
    const rawY = base?.playerY ?? QUIME_SPAWN.y;
    const safeX =
      rawX >= 2 && rawX < QUIME_MAP_WIDTH - 2 && isQuimeTileWalkable(rawX, rawY)
        ? rawX
        : QUIME_SPAWN.x;
    const safeY =
      rawY >= 2 && rawY < QUIME_MAP_HEIGHT - 2 && isQuimeTileWalkable(safeX, rawY)
        ? rawY
        : QUIME_SPAWN.y;
    return {
      avatar: base?.avatar ?? DEFAULT_QUIME_AVATAR,
      playerX: safeX,
      playerY: safeY,
      facing: base?.facing ?? 'down',
      pocket: base?.pocket ?? createInitialQuimePocketSave(),
      npcMemories: base?.npcMemories ?? {},
    };
  }, [data.quime]);

  const [playerX, setPlayerX] = useState(savedQuime.playerX);
  const [playerY, setPlayerY] = useState(savedQuime.playerY);
  const [facing, setFacing] = useState<'up' | 'down' | 'left' | 'right'>(savedQuime.facing);
  const [walkStep, setWalkStep] = useState<0 | 1>(0);
  const [playerTrail, setPlayerTrail] = useState<TrailStep[]>([
    { x: savedQuime.playerX, y: Math.max(1, savedQuime.playerY - 1), dir: savedQuime.facing },
  ]);
  const [followerEmote, setFollowerEmote] = useState<{ symbol: string; expiresAt: number } | null>(null);

  const [activeInteriorId, setActiveInteriorId] = useState<QuimeInteriorId | null>(null);
  const [overworldReturnPos, setOverworldReturnPos] = useState<{ x: number; y: number }>({
    x: savedQuime.playerX,
    y: savedQuime.playerY,
  });
  const [fadeOverlay, setFadeOverlay] = useState(false);

  const [phpFreeRoamActive, setPhpFreeRoamActive] = useState(false);
  const [includeAllSpaces, setIncludeAllSpaces] = useState(false);
  const [dayPhase, setDayPhase] = useState<QuimeDayPhase>('manha');

  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showArcadeShop, setShowArcadeShop] = useState(false);
  const [showPizzeriaShop, setShowPizzeriaShop] = useState(false);
  const [showTeleportModal, setShowTeleportModal] = useState(false);
  const [pokeMenuTab, setPokeMenuTab] = useState<'party' | 'box' | 'pokedex' | 'shop' | null>(null);
  const [activeBattle, setActiveBattle] = useState<ActiveBattleEncounter | null>(null);
  const [multiPhaseEncounter, setMultiPhaseEncounter] = useState<{
    kind: 'legendary' | 'gym';
    phase: 1 | 2 | 3;
    shrine?: QuimeLegendaryShrine;
    trainer?: QuimeTrainerDef;
  } | null>(null);
  const [pendingWildEncounter, setPendingWildEncounter] = useState<ActiveBattleEncounter | null>(null);
  const [showStarterModal, setShowStarterModal] = useState(false);
  const [isShiftHeld, setIsShiftHeld] = useState(false);
  const [playerEmote, setPlayerEmote] = useState<{ symbol: string; expiresAt: number } | null>(null);

  // P2P Multiplayer State
  const p2pRoomRef = useRef<P2pSessionRoom | null>(null);
  const [p2pRoomCode, setP2pRoomCode] = useState<string | null>(null);
  const [remotePeersMap, setRemotePeersMap] = useState<Record<string, RemoteQuimePeer>>({});
  const [showMpMenu, setShowMpMenu] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [p2pChatInput, setP2pChatInput] = useState('');
  const [selectedFriendPeer, setSelectedFriendPeer] = useState<RemoteQuimePeer | null>(null);
  const [incomingPvp, setIncomingPvp] = useState<{
    fromPeerId: string;
    fromName: string;
    party: QuimePocketMonsterSave[];
  } | null>(null);
  const [activePvp, setActivePvp] = useState<{
    opponentPeerId: string;
    opponentName: string;
    opponentParty: QuimePocketMonsterSave[];
  } | null>(null);
  const [incomingPvpMove, setIncomingPvpMove] = useState<{ turn: number; moveIndex: number } | null>(null);

  const remotePeersList = useMemo(() => Object.values(remotePeersMap), [remotePeersMap]);
  const onlineCount = Math.min(4, 1 + remotePeersList.length);

  const economy = useMemo(() => ensureQuimeEconomy(data), [data]);
  const activeBuffs = useMemo(() => getActiveQuimeBuffs(economy), [economy]);

  const disconnectP2pRoom = useCallback(() => {
    const room = p2pRoomRef.current;
    if (room) {
      room.send({ type: 'quime_leave', peerId: room.peerId });
      room.close();
      p2pRoomRef.current = null;
    }
    setP2pRoomCode(null);
    setRemotePeersMap({});
    setSelectedFriendPeer(null);
  }, []);

  const connectP2pRoom = useCallback(
    async (rawCode: string, isHost: boolean) => {
      const code = rawCode.trim().toUpperCase();
      if (!code) return;
      disconnectP2pRoom();
      const room = new P2pSessionRoom({
        roomId: `QUIME_${code}`,
        kind: 'coop',
        isHost,
        displayName: savedQuime.avatar.trainerName || 'Viajante',
      });

      room.onPacket((pkt) => {
        if (pkt.type === 'quime_state') {
          if (pkt.peerId === room.peerId) return;
          setRemotePeersMap((prev) => {
            if (!prev[pkt.peerId] && Object.keys(prev).length >= 3) return prev; // Max 4 players total
            return {
              ...prev,
              [pkt.peerId]: {
                ...(prev[pkt.peerId] ?? {}),
                peerId: pkt.peerId,
                name: pkt.name,
                x: pkt.x,
                y: pkt.y,
                facing: pkt.facing,
                state: pkt.state,
                scene: pkt.scene,
                avatar: pkt.avatar,
                followerDex: pkt.followerDex,
                lastSeenAt: Date.now(),
              },
            };
          });
        } else if (pkt.type === 'quime_chat') {
          if (pkt.peerId === room.peerId) return;
          setRemotePeersMap((prev) => {
            const cur = prev[pkt.peerId];
            if (!cur) return prev;
            return {
              ...prev,
              [pkt.peerId]: {
                ...cur,
                bubbleText: pkt.text,
                bubbleExpiresAt: Date.now() + 4000,
              },
            };
          });
        } else if (pkt.type === 'quime_leave') {
          setRemotePeersMap((prev) => {
            if (!prev[pkt.peerId]) return prev;
            const next = { ...prev };
            delete next[pkt.peerId];
            return next;
          });
        } else if (pkt.type === 'quime_pvp_challenge' && pkt.toPeerId === room.peerId) {
          setIncomingPvp({ fromPeerId: pkt.fromPeerId, fromName: pkt.fromName, party: pkt.party });
        } else if (pkt.type === 'quime_pvp_accept' && pkt.toPeerId === room.peerId) {
          setActivePvp({
            opponentPeerId: pkt.fromPeerId,
            opponentName: pkt.fromName,
            opponentParty: pkt.party,
          });
        } else if (pkt.type === 'quime_pvp_move' && pkt.toPeerId === room.peerId) {
          setIncomingPvpMove({ turn: pkt.turn, moveIndex: pkt.moveIndex });
        }
      });

      await room.start();
      p2pRoomRef.current = room;
      setP2pRoomCode(code);
      setShowMpMenu(false);
      onNotify(`Conectado à sala P2P ${code} de Quimê!`);
    },
    [disconnectP2pRoom, onNotify, savedQuime.avatar.trainerName]
  );

  // Auto-join from Chat Invite or ?quimeRoom=XYZ
  useEffect(() => {
    if (!pendingQuimeRoom) return;
    void connectP2pRoom(pendingQuimeRoom.roomId, pendingQuimeRoom.isHost);
    onConsumePendingQuimeRoom?.();
  }, [connectP2pRoom, onConsumePendingQuimeRoom, pendingQuimeRoom]);

  // Clean leave on tab close / unmount + prune stale peers (> 2.8s without heartbeat)
  useEffect(() => {
    const onBeforeUnload = () => {
      const room = p2pRoomRef.current;
      if (room) room.send({ type: 'quime_leave', peerId: room.peerId });
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onBeforeUnload);
    const pruneId = window.setInterval(() => {
      const cutoff = Date.now() - 2800;
      setRemotePeersMap((prev) => {
        let changed = false;
        const next: Record<string, RemoteQuimePeer> = {};
        for (const [id, peer] of Object.entries(prev)) {
          if ((peer.lastSeenAt ?? 0) >= cutoff) {
            next[id] = peer;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 800);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onBeforeUnload);
      window.clearInterval(pruneId);
      disconnectP2pRoom();
    };
  }, [disconnectP2pRoom]);

  // ~16 Hz P2P state broadcast
  useEffect(() => {
    if (!p2pRoomCode || !p2pRoomRef.current) return;
    const id = window.setInterval(() => {
      const room = p2pRoomRef.current;
      if (!room) return;
      room.send({
        type: 'quime_state',
        peerId: room.peerId,
        name: savedQuime.avatar.trainerName || 'Viajante',
        x: playerX,
        y: playerY,
        facing,
        state: isShiftHeld ? 'run' : 'walk',
        scene: activeInteriorId ?? 'overworld',
        avatar: savedQuime.avatar,
        followerDex: getPokemonSpeciesById(savedQuime.pocket.party[0]?.speciesId ?? '')?.dexNumber ?? null,
        sentAt: Date.now(),
      });
    }, 65);
    return () => window.clearInterval(id);
  }, [activeInteriorId, facing, isShiftHeld, p2pRoomCode, playerX, playerY, savedQuime.avatar, savedQuime.pocket.party]);

  const handleUpdateEconomy = useCallback(
    (updater: (eco: QuimeEconomyState) => QuimeEconomyState) => {
      const nextCasual = applyQuimeEconomyUpdate(data, (eco) => updater(eco));
      onUpdateCasual(nextCasual);
    },
    [data, onUpdateCasual]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setIsShiftHeld(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setIsShiftHeld(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // OC NPCs built 100% from Fichas de Personagem (ZERO old generic NPCs!)
  const [npcs, setNpcs] = useState<QuimeNpcRuntime[]>(() =>
    createOcNpcStates(allCharacterNotes, savedQuime.npcMemories, {
      universeId: activeUniverseId,
      includeAllSpaces: false,
    })
  );

  // Rebuild OC roster when character sheets or space toggle changes
  useEffect(() => {
    setNpcs((prev) => {
      const mems = { ...savedQuime.npcMemories, ...serializeNpcMemories(prev) };
      return createOcNpcStates(allCharacterNotes, mems, {
        universeId: activeUniverseId,
        includeAllSpaces,
      });
    });
  }, [allCharacterNotes, activeUniverseId, includeAllSpaces, savedQuime.npcMemories]);

  // Active RPG dialogue with an OC
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [dialogueHistory, setDialogueHistory] = useState<Array<{ role: 'user' | 'model'; text: string }>>([]);
  const [dialogueInput, setDialogueInput] = useState('');
  const [dialogueBusy, setDialogueBusy] = useState(false);
  const [dialogueSource, setDialogueSource] = useState<'gemma' | 'offline'>('offline');
  const [streamingText, setStreamingText] = useState('');

  const stepsSinceEncounterRef = useRef(0);
  const activeInterior = activeInteriorId ? QUIME_INTERIORS[activeInteriorId] : null;
  const currentScope: 'overworld' | QuimeInteriorId = activeInteriorId ?? 'overworld';

  const activeNpc = useMemo(
    () => (activeNpcId ? npcs.find((n) => n.id === activeNpcId) ?? null : null),
    [activeNpcId, npcs]
  );

  // Resolve player's active Pokémon follower
  const playerFollowerMon = useMemo<QuimePocketMonsterSave | null>(() => {
    const party = savedQuime.pocket.party;
    if (party.length === 0) return null;
    if (savedQuime.pocket.followerUid === null) return null;
    if (savedQuime.pocket.followerUid) {
      const found = party.find((m) => m.uid === savedQuime.pocket.followerUid);
      if (found) return found;
    }
    return party.find((m) => m.hp > 0) ?? party[0] ?? null;
  }, [savedQuime.pocket.party, savedQuime.pocket.followerUid]);

  const playerFollowerDex = useMemo(() => {
    if (!playerFollowerMon) return null;
    return getPokemonSpeciesById(playerFollowerMon.speciesId)?.dexNumber ?? null;
  }, [playerFollowerMon]);

  const playerFollowersDex = useMemo(() => {
    if (savedQuime.pocket.followerUid === 'ALL') {
      return savedQuime.pocket.party
        .filter((m) => m.hp > 0)
        .slice(0, 6)
        .map((m) => getPokemonSpeciesById(m.speciesId)?.dexNumber ?? 0)
        .filter((d) => d > 0);
    }
    return playerFollowerDex ? [playerFollowerDex] : [];
  }, [playerFollowerDex, savedQuime.pocket.followerUid, savedQuime.pocket.party]);

  const buildSoulHeroParty = useCallback((): SoulHeroInput[] => {
    const top3 = savedQuime.pocket.party.filter((m) => m.hp > 0).slice(0, 3);
    if (top3.length === 0) return [];
    const roleColors = ['#38BDF8', '#EC4899', '#22C55E'];
    return top3.map((mon, idx) => {
      const sp = getPokemonSpeciesById(mon.speciesId);
      const maxHp = Math.max(40, Math.min(180, Math.round(mon.maxHp * 0.85)));
      return {
        id: mon.uid,
        name: mon.nickname || sp?.name || `Herói ${idx + 1}`,
        speciesId: mon.speciesId,
        typeColor: roleColors[idx % roleColors.length],
        maxHp,
        hp: Math.max(1, Math.min(maxHp, Math.round((mon.hp / Math.max(1, mon.maxHp)) * maxHp))),
        atk: Math.max(12, Math.round(mon.atk * 0.32)),
        def: Math.max(2, Math.round(mon.def * 0.08)),
      };
    });
  }, [savedQuime.pocket.party]);

  const buildLegendarySoulEnemies = useCallback((sh: QuimeLegendaryShrine): SoulEnemyInput[] => {
    const sp = getPokemonSpeciesById(sh.speciesId);
    return [
      {
        id: `soul_${sh.id}_boss`,
        name: sp?.name ?? sh.name,
        title: sh.name,
        maxHp: 150 + sh.level * 2,
        color: sh.auraColor,
        speciesId: sh.speciesId,
      },
      {
        id: `soul_${sh.id}_guard1`,
        name: 'Guardião Astral',
        title: 'Sombra do Altar',
        maxHp: 90,
        color: '#A855F7',
        emoji: '👁️',
      },
      {
        id: `soul_${sh.id}_guard2`,
        name: 'Eco Elemental',
        title: 'Guardião Rúnico',
        maxHp: 90,
        color: '#38BDF8',
        emoji: '✨',
      },
    ];
  }, []);

  const persistQuime = useCallback(
    (patch: Partial<QuimeSaveData>) => {
      const syncedEconomy = patch.pocket
        ? { ...economy, coins: patch.pocket.inventory.coins }
        : economy;
      const nextQuime: QuimeSaveData = {
        ...savedQuime,
        ...patch,
        economy: patch.economy ?? syncedEconomy,
      };
      onUpdateCasual({
        quime: nextQuime,
        highScores: {
          ...data.highScores,
          pocketDexCaught: Math.max(
            data.highScores.pocketDexCaught ?? 0,
            nextQuime.pocket.caughtIds.length
          ),
        },
      });
    },
    [data.highScores, economy, onUpdateCasual, savedQuime]
  );

  // Fast smooth transition helper between overworld & interior
  const transitionScene = useCallback((fn: () => void) => {
    setFadeOverlay(true);
    window.setTimeout(() => {
      fn();
      window.setTimeout(() => setFadeOverlay(false), 110);
    }, 110);
  }, []);

  const enterInterior = useCallback(
    (interiorId: QuimeInteriorId, returnX: number, returnY: number) => {
      const interior = QUIME_INTERIORS[interiorId];
      if (!interior) return;
      setOverworldReturnPos({ x: returnX, y: returnY });
      persistQuime({ playerX: returnX, playerY: returnY, facing: 'down' });
      transitionScene(() => {
        setActiveInteriorId(interiorId);
        setPlayerX(interior.spawnX);
        setPlayerY(interior.spawnY);
        setFacing('up');
        setPlayerTrail([{ x: interior.spawnX, y: Math.min(interior.height - 2, interior.spawnY + 1), dir: 'up' }]);
      });
    },
    [persistQuime, transitionScene]
  );

  const exitInterior = useCallback(() => {
    transitionScene(() => {
      setActiveInteriorId(null);
      setPlayerX(overworldReturnPos.x);
      setPlayerY(overworldReturnPos.y);
      setFacing('down');
      setPlayerTrail([
        { x: overworldReturnPos.x, y: Math.max(1, overworldReturnPos.y - 1), dir: 'down' },
      ]);
    });
  }, [overworldReturnPos, transitionScene]);

  // NPC simulation tick
  const modalsOpen =
    showAvatarModal ||
    showArcadeShop ||
    showPizzeriaShop ||
    showTeleportModal ||
    pokeMenuTab !== null ||
    activeBattle !== null ||
    multiPhaseEncounter !== null ||
    showStarterModal ||
    phpFreeRoamActive;

  useEffect(() => {
    if (modalsOpen) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNpcs((prev) =>
        stepNpcsTick(
          prev,
          120,
          now,
          playerX,
          playerY,
          currentScope,
          activeNpcId,
          (npcId, patch) => {
            setNpcs((curr) => curr.map((n) => (n.id === npcId ? { ...n, ...patch } : n)));
          }
        )
      );
    }, 120);
    return () => window.clearInterval(id);
  }, [activeNpcId, currentScope, modalsOpen, playerX, playerY]);

  // Start a wild encounter
  const triggerWildEncounter = useCallback(
    (zone: NonNullable<ReturnType<typeof getWildZoneAt>>) => {
      const totalWeight = zone.encounters.reduce((acc, e) => acc + e.weight, 0);
      let roll = Math.random() * totalWeight;
      let pickedId = zone.encounters[0].speciesId;
      for (const enc of zone.encounters) {
        roll -= enc.weight;
        if (roll <= 0) {
          pickedId = enc.speciesId;
          break;
        }
      }
      const level = zone.minLv + Math.floor(Math.random() * (zone.maxLv - zone.minLv + 1));
      const isShiny = Math.random() < 0.04;
      const wildMon = createPocketMonster(pickedId, level, isShiny);
      const sp = SPECIES_BY_ID.get(pickedId);
      const encounter: ActiveBattleEncounter = {
        kind: 'wild',
        rewardCoins: level * 14,
        intro: `${isShiny ? '✨ SHINY! ' : ''}Um ${sp?.name ?? pickedId} selvagem apareceu em ${zone.name}!`,
        enemyParty: [wildMon],
      };

      if (!savedQuime.pocket.starterChosen || savedQuime.pocket.party.length === 0) {
        setPendingWildEncounter(encounter);
        setShowStarterModal(true);
      } else {
        setActiveBattle(encounter);
      }
    },
    [savedQuime.pocket.party.length, savedQuime.pocket.starterChosen]
  );

  // Movement handler (both overworld & interior)
  const handleMoveDir = useCallback(
    (dir: 'up' | 'down' | 'left' | 'right') => {
      if (modalsOpen || activeNpcId) return;
      setFacing(dir);
      const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
      const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
      const nx = playerX + dx;
      const ny = playerY + dy;

      if (activeInterior) {
        if (isInteriorExitTile(activeInterior, nx, ny)) {
          exitInterior();
          return;
        }
        if ((activeInterior.gymTrainers ?? []).some((t) => t.x === nx && t.y === ny)) return;
        if (!isInteriorTileWalkable(activeInterior, nx, ny)) return;
        setPlayerTrail((prev) => [{ x: playerX, y: playerY, dir }, ...prev].slice(0, 12));
        setPlayerX(nx);
        setPlayerY(ny);
        setWalkStep((s) => (s === 0 ? 1 : 0));
        return;
      }

      if (!isQuimeTileWalkable(nx, ny)) return;
      setPlayerTrail((prev) => [{ x: playerX, y: playerY, dir }, ...prev].slice(0, 12));
      setPlayerX(nx);
      setPlayerY(ny);
      setWalkStep((s) => (s === 0 ? 1 : 0));

      // Trainer Line-of-Sight instant challenge (ZERO IA!)
      const spottedBy = getTrainerInSight(nx, ny, new Set(savedQuime.pocket.defeatedTrainers));
      if (spottedBy) {
        setPlayerEmote({ symbol: '!', expiresAt: Date.now() + 1800 });
        const encounter: ActiveBattleEncounter = {
          kind: 'trainer',
          trainerId: spottedBy.id,
          trainerName: spottedBy.name,
          badgeName: spottedBy.badgeName,
          rewardCoins: spottedBy.rewardCoins,
          intro: spottedBy.intro,
          enemyParty: spottedBy.party.map((p) => createPocketMonster(p.speciesId, p.level)),
        };
        if (!savedQuime.pocket.starterChosen || savedQuime.pocket.party.length === 0) {
          setPendingWildEncounter(encounter);
          setShowStarterModal(true);
        } else {
          setActiveBattle(encounter);
        }
        return;
      }

      // Ground item pickup
      const pickup = QUIME_GROUND_ITEMS.find(
        (p) => p.x === nx && p.y === ny && !savedQuime.pocket.collectedPickups.includes(p.id)
      );
      if (pickup) {
        const nextPocket: QuimePocketSave = {
          ...savedQuime.pocket,
          collectedPickups: [...savedQuime.pocket.collectedPickups, pickup.id],
          inventory: {
            ...savedQuime.pocket.inventory,
            [pickup.item]: savedQuime.pocket.inventory[pickup.item] + pickup.qty,
          },
        };
        persistQuime({ pocket: nextPocket, playerX: nx, playerY: ny, facing: dir });
        onNotify(`Você encontrou ${pickup.label}!`);
        casualSfx.victory();
      }

      // Wild encounter check
      const zone = getWildZoneAt(nx, ny);
      if (zone) {
        stepsSinceEncounterRef.current += 1;
        if (stepsSinceEncounterRef.current >= 3 && Math.random() < 0.22) {
          stepsSinceEncounterRef.current = 0;
          triggerWildEncounter(zone);
        }
      }
    },
    [
      activeInterior,
      activeNpcId,
      exitInterior,
      modalsOpen,
      onNotify,
      persistQuime,
      playerX,
      playerY,
      savedQuime.pocket,
      triggerWildEncounter,
    ]
  );

  // Pet/interact with player's Pokémon follower
  const handleInteractFollower = useCallback(() => {
    if (!playerFollowerMon) return;
    const mood = FOLLOWER_MOODS[Math.floor(Math.random() * FOLLOWER_MOODS.length)];
    setFollowerEmote({ symbol: mood.symbol, expiresAt: Date.now() + 2200 });
    onNotify(`${playerFollowerMon.nickname} ${mood.text}`);
    casualSfx.click();
  }, [onNotify, playerFollowerMon]);

  // Open RPG dialogue with an OC (instant SSE streaming!)
  const openNpcDialogue = useCallback(
    async (npc: QuimeNpcRuntime) => {
      setActiveNpcId(npc.id);
      setDialogueHistory([]);
      setDialogueInput('');
      setDialogueBusy(true);
      setStreamingText('');
      const greeting = 'Oi!';
      const res = await talkToNpc(npc, greeting, [], (chunk) => {
        setStreamingText(chunk);
      });
      setStreamingText('');
      setDialogueBusy(false);
      setDialogueSource(res.source);
      setDialogueHistory([{ role: 'model', text: res.reply }]);
      const updatedNpcs = npcs.map((n) =>
        n.id === npc.id ? { ...n, ...res.updatedNpcPatch } : n
      );
      setNpcs(updatedNpcs);
      persistQuime({ npcMemories: serializeNpcMemories(updatedNpcs) });
    },
    [npcs, persistQuime]
  );

  const handleSendNpcMessage = useCallback(
    async (textToSend?: string) => {
      if (!activeNpc || dialogueBusy) return;
      const msg = (textToSend ?? dialogueInput).trim();
      if (!msg) return;
      setDialogueInput('');
      const nextHistory = [...dialogueHistory, { role: 'user' as const, text: msg }];
      setDialogueHistory(nextHistory);
      setDialogueBusy(true);
      setStreamingText('');

      const res = await talkToNpc(activeNpc, msg, nextHistory, (chunk) => {
        setStreamingText(chunk);
      });
      setStreamingText('');
      setDialogueBusy(false);
      setDialogueSource(res.source);
      setDialogueHistory([...nextHistory, { role: 'model', text: res.reply }]);
      const updatedNpcs = npcs.map((n) =>
        n.id === activeNpc.id ? { ...n, ...res.updatedNpcPatch } : n
      );
      setNpcs(updatedNpcs);
      persistQuime({ npcMemories: serializeNpcMemories(updatedNpcs) });
    },
    [activeNpc, dialogueBusy, dialogueHistory, dialogueInput, npcs, persistQuime]
  );

  // Start real Poké Sabor Trainer Battle against an OC's configured Pokémon team!
  const handleBattleOc = useCallback(
    (npc: QuimeNpcRuntime) => {
      if (!npc.podeBatalhar || npc.pokemonTeam.length === 0) return;
      const enemyParty = npc.pokemonTeam.map((slot) => {
        const mon = createPocketMonster(slot.speciesId, slot.level, false);
        if (slot.nickname?.trim()) mon.nickname = slot.nickname.trim();
        return mon;
      });
      const encounter: ActiveBattleEncounter = {
        kind: 'trainer',
        trainerId: `oc_${npc.id}`,
        trainerName: npc.name,
        trainerPortraitUrl: npc.portraitUrl,
        rewardCoins: Math.max(120, enemyParty.reduce((s, m) => s + m.level * 12, 0)),
        intro: `${npc.name} aceitou seu desafio de batalha Pokémon!`,
        enemyParty,
      };
      setActiveNpcId(null);
      if (!savedQuime.pocket.starterChosen || savedQuime.pocket.party.length === 0) {
        setPendingWildEncounter(encounter);
        setShowStarterModal(true);
      } else {
        setActiveBattle(encounter);
      }
    },
    [savedQuime.pocket.party.length, savedQuime.pocket.starterChosen]
  );

  // Compute contextual proximity interaction
  const nearbyContext = useMemo(() => {
    const curScene = activeInterior?.id ?? 'overworld';
    const nearFriend = remotePeersList.find(
      (p) => p.scene === curScene && Math.hypot(p.x - playerX, p.y - playerY) <= 2.2
    );
    if (nearFriend) {
      return {
        type: 'friend' as const,
        friend: nearFriend,
        label: `Interagir com ${nearFriend.name}`,
      };
    }

    if (activeInterior) {
      const gymTr = (activeInterior.gymTrainers ?? []).find(
        (t) => Math.abs(t.x - playerX) <= 1 && Math.abs(t.y - playerY) <= 1
      );
      if (gymTr) {
        const defeated = savedQuime.pocket.defeatedTrainers.includes(gymTr.id);
        return {
          type: 'trainer' as const,
          trainer: gymTr,
          label: defeated ? `Revanche: ${gymTr.name}` : `Desafiar ${gymTr.name}`,
        };
      }
      const station = getInteriorStationNear(activeInterior, playerX, playerY);
      if (station) return { type: 'station' as const, station, label: station.action.label };
      const npc = findNearestNpc(npcs, playerX, playerY, activeInterior.id, 2.2);
      if (npc) return { type: 'npc' as const, npc, label: `Conversar com ${npc.name}` };
      return null;
    }

    const shrine = getLegendaryShrineNear(playerX, playerY);
    if (shrine) {
      return {
        type: 'shrine' as const,
        shrine,
        label: `Inspecionar Altar: ${shrine.name}`,
      };
    }

    const building = getBuildingAtDoor(playerX, playerY);
    if (building) return { type: 'building' as const, building, label: `Entrar em ${building.name}` };

    const service = getServiceAtPos(playerX, playerY);
    if (service) return { type: 'service' as const, service, label: `Entrar em ${service.label}` };

    const enc = getWorldEncounterNear(playerX, playerY);
    if (enc) {
      return {
        type: 'world_encounter' as const,
        enc,
        label:
          enc.kind === 'fnf'
            ? `Batalha Musical vs ${enc.name} (FNF Slá)`
            : `Encontro: ${enc.name} (Conto de Baixo)`,
      };
    }

    const trainer = QUIME_TRAINERS.find(
      (t) => Math.abs(t.x - playerX) <= 1 && Math.abs(t.y - playerY) <= 1
    );
    if (trainer) {
      const defeated = savedQuime.pocket.defeatedTrainers.includes(trainer.id);
      return {
        type: 'trainer' as const,
        trainer,
        label: defeated ? `Revanche contra ${trainer.name}` : `Desafiar ${trainer.name}`,
      };
    }

    const npc = findNearestNpc(npcs, playerX, playerY, 'overworld', 2.4);
    if (npc) return { type: 'npc' as const, npc, label: `Conversar com ${npc.name}` };

    return null;
  }, [activeInterior, npcs, playerX, playerY, savedQuime.pocket.defeatedTrainers]);

  const handleInteract = useCallback(() => {
    if (modalsOpen || activeNpcId) return;

    if (!nearbyContext) {
      // Check if facing player's own follower
      if (playerFollowerMon && playerTrail[0]) {
        const dx = playerX - playerTrail[0].x;
        const dy = playerY - playerTrail[0].y;
        const facingFollower =
          (facing === 'up' && dy > 0) ||
          (facing === 'down' && dy < 0) ||
          (facing === 'left' && dx > 0) ||
          (facing === 'right' && dx < 0);
        if (facingFollower) {
          handleInteractFollower();
        }
      }
      return;
    }

    switch (nearbyContext.type) {
      case 'building':
        enterInterior(
          nearbyContext.building.id,
          nearbyContext.building.returnX,
          nearbyContext.building.returnY
        );
        break;
      case 'service':
        enterInterior(nearbyContext.service.id, nearbyContext.service.x, nearbyContext.service.y);
        break;
      case 'station': {
        const act = nearbyContext.station.action;
        if (act.type === 'php_free_roam') {
          setPhpFreeRoamActive(true);
        } else if (act.type === 'game') {
          onEnterGame(act.gameId);
        } else if (act.type === 'heal_party') {
          const healed = healAllPartyAtCenter(savedQuime.pocket.party);
          persistQuime({ pocket: { ...savedQuime.pocket, party: healed } });
          setPlayerEmote({ symbol: '♥', expiresAt: Date.now() + 2000 });
          onNotify('Equipe 100% restaurada no Centro Poké!');
          casualSfx.victory();
        } else if (act.type === 'open_avatar') {
          setShowAvatarModal(true);
        } else if (act.type === 'open_shop') {
          setPokeMenuTab('shop');
        } else if (act.type === 'open_box') {
          setPokeMenuTab('box');
        } else if (act.type === 'open_arcade_shop') {
          setShowArcadeShop(true);
        } else if (act.type === 'open_pizzeria_shop') {
          setShowPizzeriaShop(true);
        }
        break;
      }
      case 'world_encounter':
        persistQuime({ playerX, playerY, facing });
        onEnterGame(nearbyContext.enc.kind, { worldEncounter: nearbyContext.enc });
        break;
      case 'trainer': {
        const tr = nearbyContext.trainer;
        setPlayerEmote({ symbol: '!', expiresAt: Date.now() + 1800 });
        if (tr.badgeName) {
          const p1Party = tr.party.slice(0, Math.max(1, Math.ceil(tr.party.length / 2)));
          const encounter: ActiveBattleEncounter = {
            kind: 'trainer',
            trainerId: `${tr.id}_p1`,
            trainerName: tr.name,
            rewardCoins: 0,
            phaseLabel: 'Fase 1/3 · Aquecimento do Líder',
            intro: `[Fase 1/3] ${tr.intro}`,
            enemyParty: p1Party.map((p) => createPocketMonster(p.speciesId, Math.max(5, p.level - 2))),
          };
          if (!savedQuime.pocket.starterChosen || savedQuime.pocket.party.length === 0) {
            setPendingWildEncounter(encounter);
            setShowStarterModal(true);
          } else {
            setMultiPhaseEncounter({ kind: 'gym', phase: 1, trainer: tr });
            setActiveBattle(encounter);
          }
          break;
        }
        const encounter: ActiveBattleEncounter = {
          kind: 'trainer',
          trainerId: tr.id,
          trainerName: tr.name,
          badgeName: tr.badgeName,
          rewardCoins: tr.rewardCoins,
          intro: tr.intro,
          enemyParty: tr.party.map((p) => createPocketMonster(p.speciesId, p.level)),
        };
        if (!savedQuime.pocket.starterChosen || savedQuime.pocket.party.length === 0) {
          setPendingWildEncounter(encounter);
          setShowStarterModal(true);
        } else {
          setActiveBattle(encounter);
        }
        break;
      }
      case 'shrine': {
        const sh = nearbyContext.shrine;
        if (savedQuime.pocket.badges < sh.requiredBadges) {
          onNotify(`Selo fechado! Requer ${sh.requiredBadges} Insígnia(s) de Ginásio para invocar ${sh.name}.`);
          break;
        }
        if (sh.requiredResource && economy.resources[sh.requiredResource.key] <= 0) {
          onNotify(`Altar de ${sh.name} exige ${sh.requiredResource.label}!`);
          break;
        }
        const bossMon = createPocketMonster(sh.speciesId, Math.max(15, sh.level - 4), false);
        const encounter: ActiveBattleEncounter = {
          kind: 'wild',
          isLegendary: true,
          auraColor: sh.auraColor,
          disableCatch: true,
          phaseLabel: 'Fase 1/3 · Guardião Desperto',
          rewardCoins: 0,
          intro: `[Fase 1/3] Enfraqueça a forma física de ${sh.name} antes da Batalha de Alma!`,
          enemyParty: [bossMon],
        };
        if (!savedQuime.pocket.starterChosen || savedQuime.pocket.party.length === 0) {
          setPendingWildEncounter(encounter);
          setShowStarterModal(true);
        } else {
          setMultiPhaseEncounter({ kind: 'legendary', phase: 1, shrine: sh });
          setActiveBattle(encounter);
        }
        break;
      }
      case 'npc':
        void openNpcDialogue(nearbyContext.npc);
        break;
      case 'friend':
        setSelectedFriendPeer(nearbyContext.friend);
        break;
    }
  }, [
    activeNpcId,
    enterInterior,
    facing,
    handleInteractFollower,
    modalsOpen,
    nearbyContext,
    onEnterGame,
    onNotify,
    openNpcDialogue,
    persistQuime,
    playerFollowerMon,
    playerTrail,
    playerX,
    playerY,
    savedQuime.pocket,
  ]);

  const visibleNpcs = useMemo(
    () =>
      npcs
        .filter((n) => n.locationScope === currentScope)
        .map((n) => ({
          id: n.id,
          name: n.name,
          role: n.role,
          x: n.x,
          y: n.y,
          facing: n.facing,
          walkStep: n.walkStep,
          avatar: n.avatar,
          bubbleText: n.bubbleText,
          bubbleIsAi: n.bubbleSource === 'gemma',
          followerDexNumber: n.followerDexNumber,
          trail: n.trail,
        })),
    [currentScope, npcs]
  );

  const locationLabel = activeInterior
    ? activeInterior.name
    : getLocationLabelAt(playerX, playerY);

  const lastZoneToastRef = useRef<string>(locationLabel);
  useEffect(() => {
    if (activeInterior) return;
    if (locationLabel !== lastZoneToastRef.current) {
      lastZoneToastRef.current = locationLabel;
      if (!locationLabel.startsWith('Entrada:') && locationLabel !== 'Ruas de Quimê') {
        onNotify(`Área: ${locationLabel}`);
      }
    }
  }, [activeInterior, locationLabel, onNotify]);

  const handlePhpShiftVictory = useCallback(
    (nightNum: number, ucnScore: number, rewardQ: number) => {
      const nextCasual = applyQuimeEconomyUpdate(
        {
          ...data,
          highScores: {
            ...data.highScores,
            fnafNightsCleared: Math.max(data.highScores.fnafNightsCleared ?? 0, nightNum),
            fnafBestCustomTotal: Math.max(data.highScores.fnafBestCustomTotal ?? 0, ucnScore),
          },
        },
        (eco) => {
          const simPrev = eco.pizzeriaSim!;
          const newTrophies = [...simPrev.unlockedTrophies];
          if (ucnScore >= 100 && !newTrophies.includes('ucn_100')) newTrophies.push('ucn_100');
          if (ucnScore >= 500 && !newTrophies.includes('ucn_500')) newTrophies.push('ucn_500');
          if (ucnScore >= 1000 && !newTrophies.includes('ucn_1000')) newTrophies.push('ucn_1000');
          return {
            ...eco,
            coins: eco.coins + rewardQ,
            resources: {
              ...eco.resources,
              pizzaSnacks: eco.resources.pizzaSnacks + 2,
              trophies: eco.resources.trophies + 1,
            },
            pizzeriaSim: {
              ...simPrev,
              bestUcnScore: Math.max(simPrev.bestUcnScore, ucnScore),
              unlockedTrophies: newTrophies,
            },
          };
        }
      );
      onUpdateCasual(nextCasual);
      onNotify(`06:00 AM na UCN (${ucnScore} pts)! +${rewardQ} Q$, +2 Pizzas Especiais e +1 Troféu!`);
    },
    [data, onUpdateCasual, onNotify]
  );

  const handlePhpExit = useCallback(() => {
    setPhpFreeRoamActive(false);
  }, []);

  // Fullscreen PHP Extreme Free-Roam + Day Pizzeria Sim + Night UCN!
  if (phpFreeRoamActive) {
    return (
      <QuimePhpExtremeFreeRoam
        playerAvatar={savedQuime.avatar}
        nightsCleared={data.highScores.fnafNightsCleared ?? 0}
        economy={economy}
        onUpdateEconomy={handleUpdateEconomy}
        onShiftVictory={handlePhpShiftVictory}
        onNotify={onNotify}
        onExit={handlePhpExit}
      />
    );
  }

  return (
    <div className="relative w-full h-full flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* Compact Single-Line Top HUD */}
      <header className="h-12 px-3 bg-slate-950/95 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setShowAvatarModal(true)}
            className="inline-flex items-center gap-2 px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-colors"
            title="Personalizar Avatar"
          >
            <QuimeAvatarSvg avatar={savedQuime.avatar} size={22} />
            <span className="text-xs font-bold truncate max-w-[100px]">
              {savedQuime.avatar.trainerName}
            </span>
          </button>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-200 truncate">
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{locationLabel}</span>
          </div>

          {activeInterior && (
            <button
              type="button"
              onClick={exitInterior}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-bold text-amber-200 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Sair à Rua</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* OCs Scope Toggle or Notice */}
          {npcs.length === 0 ? (
            <button
              type="button"
              onClick={() => onOpenCharacters?.()}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-pink-500/15 hover:bg-pink-500/25 border border-pink-400/35 text-[11px] font-semibold text-pink-200"
              title="Ative fichas na seção Quimê (Cidade) para povoar a cidade com seus personagens"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Sem OCs em Quimê · Abrir Fichas</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIncludeAllSpaces((v) => !v)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[11px] text-slate-300"
              title="Alternar entre OCs deste espaço ou de todos os espaços"
            >
              {includeAllSpaces ? <Globe className="w-3.5 h-3.5 text-sky-400" /> : <Users className="w-3.5 h-3.5 text-emerald-400" />}
              <span>
                {npcs.length} OC{npcs.length === 1 ? '' : 's'} ({includeAllSpaces ? 'Todos' : 'Espaço'})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setPokeMenuTab('shop')}
            title="Quimê Coins (Q$) — Clique para abrir a Loja"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-xs font-mono font-bold text-amber-300 cursor-pointer"
          >
            <Coins className="w-3.5 h-3.5" />
            <span>{economy.coins} Q$</span>
          </button>

          <div
            title="Fichas Arcade (ganhas em Lúcia, A Cobra e trocáveis no Fliperama)"
            className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-xs font-mono font-bold text-emerald-300"
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>{economy.arcadeTokens}</span>
          </div>

          {activeBuffs.map((b) => (
            <div
              key={b.id}
              title={`${b.label}: ${b.tooltip} (${Math.ceil(b.remainingSec / 60)}m)`}
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg border text-[10px] font-bold"
              style={{
                borderColor: `${b.color}66`,
                backgroundColor: `${b.color}22`,
                color: b.color,
              }}
            >
              {b.id === 'mente_afiada' ? (
                <Zap className="w-3 h-3" />
              ) : b.id === 'nervos_de_aco' ? (
                <Shield className="w-3 h-3" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              <span className="hidden md:inline">{b.label}</span>
            </div>
          ))}

          <button
            type="button"
            onClick={() => {
              if (savedQuime.pocket.badges < 2) {
                onNotify('Teleporte (Voo) desbloqueia após conquistar 2 Insígnias de Ginásio!');
                return;
              }
              setShowTeleportModal(true);
            }}
            title={
              savedQuime.pocket.badges >= 2
                ? 'Viagem Rápida (Voo) entre biomas e ginásios'
                : 'Conquiste 2 Insígnias para desbloquear Viagem Rápida (Voo)'
            }
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
              savedQuime.pocket.badges >= 2
                ? 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/40 text-sky-200'
                : 'bg-white/[0.04] border-white/10 text-slate-400'
            }`}
          >
            <Plane className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Voo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!p2pRoomCode) {
                const newCode = createP2pRoomCode();
                void connectP2pRoom(newCode, true);
                setShowMpMenu(true);
              } else {
                setShowMpMenu((v) => !v);
              }
            }}
            title={p2pRoomCode ? `Sala P2P ${p2pRoomCode} (${onlineCount}/4 online)` : 'Convidar para Quimê (Multiplayer P2P)'}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
              p2pRoomCode
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/50 text-emerald-200'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden md:inline">
              {p2pRoomCode ? `Online • ${onlineCount}/4` : 'Convidar'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPokeMenuTab('party')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-slate-100"
            title="Equipe, PC Box, Pokédex e Loja"
          >
            <Backpack className="w-3.5 h-3.5 text-pink-400" />
            <span className="hidden sm:inline">Poké</span>
            <span className="font-mono text-[10px] text-amber-300">
              {savedQuime.pocket.party.length}/6
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setDayPhase((p) => (p === 'manha' ? 'tarde' : p === 'tarde' ? 'noite' : 'manha'))
            }
            aria-label="Alternar horário do dia"
            title={`Horário: ${dayPhase}`}
            className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-amber-300"
          >
            <Sun className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* 2D Pixel-Art Viewport */}
      <div className="relative flex-1 min-h-0">
        <QuimeWorldRenderer
          playerX={playerX}
          playerY={playerY}
          facing={facing}
          walkStep={walkStep}
          avatar={savedQuime.avatar}
          playerTrail={playerTrail}
          playerFollowerDex={playerFollowerDex}
          playerFollowersDex={playerFollowersDex}
          playerFollowerEmote={followerEmote}
          activeInterior={activeInterior}
          npcs={visibleNpcs}
          remotePeers={remotePeersList}
          collectedPickups={savedQuime.pocket.collectedPickups}
          defeatedTrainers={savedQuime.pocket.defeatedTrainers}
          dayPhase={dayPhase}
          interactionLabel={nearbyContext?.label ?? null}
          highlightTarget={highlightTarget}
          onClearHighlight={onClearHighlight}
          disabledInput={modalsOpen || Boolean(activeNpcId)}
          isRunning={isShiftHeld}
          treasureDetectorActive={economy.upgrades.treasureDetector}
          playerEmote={playerEmote}
          onMoveDir={handleMoveDir}
          onInteract={handleInteract}
          onClickFollower={handleInteractFollower}
        />

        {/* Smooth Fast Fade Transition Overlay */}
        <div
          className={`pointer-events-none absolute inset-0 bg-black transition-opacity duration-150 z-30 ${
            fadeOverlay ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* RPG Dialogue Box with OC (Streaming + Battle Button) */}
        {activeNpc && (
          <div className="absolute bottom-3 left-3 right-3 max-w-2xl mx-auto rounded-2xl bg-slate-950/95 border-2 border-pink-500/60 shadow-2xl p-3.5 z-30 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {activeNpc.portraitUrl ? (
                  <img
                    src={activeNpc.portraitUrl}
                    alt={activeNpc.name}
                    className="w-11 h-11 rounded-xl object-cover border border-pink-400/50 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-slate-900 border border-white/15 flex items-center justify-center shrink-0">
                    <QuimeAvatarSvg avatar={activeNpc.avatar} size={36} />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-white truncate">{activeNpc.name}</span>
                    {activeNpc.role && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                        {activeNpc.role}
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-pink-300">
                      {dialogueSource === 'gemma' ? 'IA Rápida' : 'Offline'}
                    </span>
                  </div>
                  {/* Poké Ball team indicator + Battle Button */}
                  {activeNpc.podeBatalhar && activeNpc.pokemonTeam.length > 0 && (
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex items-center gap-0.5">
                        {activeNpc.pokemonTeam.map((slot, i) => (
                          <PokeballIconSvg key={`${slot.speciesId}-${i}`} variant="pokeball" size={13} />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleBattleOc(activeNpc)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold shadow"
                      >
                        <Swords className="w-3 h-3" />
                        <span>Batalhar ({activeNpc.pokemonTeam.length})</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveNpcId(null)}
                aria-label="Fechar diálogo"
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Dialogue History + Live Streaming Bubble */}
            <div className="max-h-32 overflow-y-auto space-y-1.5 text-xs pr-1">
              {dialogueHistory.slice(-4).map((turn, idx) => (
                <div
                  key={idx}
                  className={`px-2.5 py-1.5 rounded-lg ${
                    turn.role === 'user'
                      ? 'bg-white/10 text-slate-200 ml-8 text-right'
                      : 'bg-pink-500/15 border border-pink-500/30 text-slate-100 mr-8'
                  }`}
                >
                  {turn.text}
                </div>
              ))}
              {dialogueBusy && (
                <div className="px-2.5 py-1.5 rounded-lg bg-pink-500/15 border border-pink-500/30 text-pink-100 mr-8">
                  {streamingText || (
                    <span className="inline-flex items-center gap-1.5 text-pink-300">
                      <MessageSquare className="w-3 h-3 animate-pulse" />
                      <span>...</span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendNpcMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={dialogueInput}
                onChange={(e) => setDialogueInput(e.target.value)}
                placeholder={`Falar com ${activeNpc.name}...`}
                disabled={dialogueBusy}
                className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white focus:outline-none focus:border-pink-400"
              />
              <button
                type="submit"
                disabled={dialogueBusy || !dialogueInput.trim()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 disabled:opacity-40 text-white text-xs font-bold"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Enviar</span>
              </button>
            </form>
          </div>
        )}
        {/* P2P Multiplayer Popover */}
        {showMpMenu && p2pRoomCode && (
          <div className="absolute top-3 right-3 z-40 w-72 rounded-2xl border border-emerald-500/40 bg-slate-950/95 p-3.5 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-emerald-300">
                Sala P2P · {p2pRoomCode} ({onlineCount}/4)
              </div>
              <button
                type="button"
                onClick={() => setShowMpMenu(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={async () => {
                const hostName = savedQuime.avatar.trainerName || 'Viajante';
                publishLocalQuimeInvite({
                  id: `quime_inv_${p2pRoomCode}`,
                  roomCode: p2pRoomCode,
                  hostName,
                  playerCount: onlineCount,
                  createdAt: Date.now(),
                });
                const currentUser = auth.currentUser;
                if (currentUser) {
                  try {
                    await sendGameInvite(
                      currentUser,
                      'pocket_monsters',
                      'Mundo Quimê',
                      `${hostName} te convidou para explorar Quimê!`,
                      p2pRoomCode,
                      onlineCount
                    );
                  } catch {
                    // local invite already published
                  }
                }
                onNotify('Convite de Quimê enviado no Chat do O-Dirã!');
              }}
              className="w-full py-2 rounded-xl bg-[#EC4899] hover:brightness-110 text-white text-xs font-bold cursor-pointer"
            >
              Enviar convite no Chat
            </button>
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}${window.location.pathname}?quimeRoom=${p2pRoomCode}`;
                void navigator.clipboard?.writeText(url);
                onNotify(`Link da sala ${p2pRoomCode} copiado!`);
              }}
              className="w-full py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              Copiar código/link da sala
            </button>
            <div className="flex gap-1.5 pt-1 border-t border-white/10">
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                placeholder="Entrar por código..."
                className="flex-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 text-xs text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!joinCodeInput.trim()) return;
                  void connectP2pRoom(joinCodeInput, false);
                  setJoinCodeInput('');
                }}
                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white cursor-pointer"
              >
                Ir
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                disconnectP2pRoom();
                setShowMpMenu(false);
                onNotify('Você saiu da sala P2P.');
              }}
              className="w-full py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-xs font-bold text-rose-200 cursor-pointer"
            >
              Sair da Sala
            </button>
          </div>
        )}

        {/* P2P Mini-Chat & Emote Bar */}
        {p2pRoomCode && !activeNpc && (
          <div className="absolute bottom-3 left-3 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-white/15 shadow-lg">
            {(['👋', '♥', '♪', '✨'] as const).map((emo) => (
              <button
                key={emo}
                type="button"
                onClick={() => {
                  setPlayerEmote({ symbol: emo, expiresAt: Date.now() + 2500 });
                  p2pRoomRef.current?.send({
                    type: 'quime_chat',
                    peerId: p2pRoomRef.current.peerId,
                    name: savedQuime.avatar.trainerName || 'Viajante',
                    text: emo,
                    isEmote: true,
                    sentAt: Date.now(),
                  });
                }}
                className="w-6 h-6 rounded-lg bg-white/5 hover:bg-white/15 text-xs cursor-pointer"
              >
                {emo}
              </button>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const txt = p2pChatInput.trim();
                if (!txt || !p2pRoomRef.current) return;
                p2pRoomRef.current.send({
                  type: 'quime_chat',
                  peerId: p2pRoomRef.current.peerId,
                  name: savedQuime.avatar.trainerName || 'Viajante',
                  text: txt,
                  sentAt: Date.now(),
                });
                setPlayerEmote({ symbol: txt.slice(0, 12), expiresAt: Date.now() + 3000 });
                setP2pChatInput('');
              }}
              className="flex items-center gap-1"
            >
              <input
                type="text"
                value={p2pChatInput}
                onChange={(e) => setP2pChatInput(e.target.value)}
                placeholder="Chat rápido..."
                maxLength={40}
                className="w-28 sm:w-36 px-2 py-1 rounded-lg bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-pink-400"
              />
              <button
                type="submit"
                className="p-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white cursor-pointer"
              >
                <Send className="w-3 h-3" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Friend Interaction Modal */}
      {selectedFriendPeer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
          <div className="w-full max-w-xs rounded-2xl border border-sky-500/40 bg-slate-900 p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-white">{selectedFriendPeer.name}</div>
              <button
                type="button"
                onClick={() => setSelectedFriendPeer(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setPlayerEmote({ symbol: '👋', expiresAt: Date.now() + 2500 });
                p2pRoomRef.current?.send({
                  type: 'quime_chat',
                  peerId: p2pRoomRef.current.peerId,
                  name: savedQuime.avatar.trainerName || 'Viajante',
                  text: '👋 Oi!',
                  isEmote: true,
                  sentAt: Date.now(),
                });
                setSelectedFriendPeer(null);
              }}
              className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
            >
              Acenar / Emote 👋
            </button>
            <button
              type="button"
              onClick={() => {
                if (!p2pRoomRef.current || savedQuime.pocket.party.length === 0) {
                  onNotify('Você precisa de pelo menos 1 Pokémon na equipe para batalhar PvP!');
                  return;
                }
                p2pRoomRef.current.send({
                  type: 'quime_pvp_challenge',
                  fromPeerId: p2pRoomRef.current.peerId,
                  fromName: savedQuime.avatar.trainerName || 'Viajante',
                  toPeerId: selectedFriendPeer.peerId,
                  party: savedQuime.pocket.party,
                });
                onNotify(`Desafio PvP enviado para ${selectedFriendPeer.name}!`);
                setSelectedFriendPeer(null);
              }}
              className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Desafiar para Batalha Pokémon PvP</span>
            </button>
          </div>
        </div>
      )}

      {/* Incoming PvP Challenge Popup */}
      {incomingPvp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/50 bg-slate-900 p-4 space-y-3 shadow-2xl text-center">
            <Swords className="w-8 h-8 text-rose-400 mx-auto" />
            <div className="text-sm font-bold text-white">
              {incomingPvp.fromName} desafiou você para uma Batalha Pokémon PvP!
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIncomingPvp(null)}
                className="flex-1 py-2 rounded-xl bg-white/10 text-xs font-bold text-slate-300 cursor-pointer"
              >
                Recusar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!p2pRoomRef.current || savedQuime.pocket.party.length === 0) {
                    onNotify('Você precisa de pelo menos 1 Pokémon na equipe!');
                    setIncomingPvp(null);
                    return;
                  }
                  p2pRoomRef.current.send({
                    type: 'quime_pvp_accept',
                    fromPeerId: p2pRoomRef.current.peerId,
                    fromName: savedQuime.avatar.trainerName || 'Viajante',
                    toPeerId: incomingPvp.fromPeerId,
                    party: savedQuime.pocket.party,
                  });
                  setActivePvp({
                    opponentPeerId: incomingPvp.fromPeerId,
                    opponentName: incomingPvp.fromName,
                    opponentParty: incomingPvp.party,
                  });
                  setIncomingPvp(null);
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
              >
                Aceitar PvP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* P2P Pokemon PvP Battle Modal */}
      {activePvp && p2pRoomRef.current && (
        <QuimePvpBattleModal
          myPeerId={p2pRoomRef.current.peerId}
          myName={savedQuime.avatar.trainerName || 'Viajante'}
          myParty={savedQuime.pocket.party}
          opponentPeerId={activePvp.opponentPeerId}
          opponentName={activePvp.opponentName}
          opponentParty={activePvp.opponentParty}
          incomingMove={incomingPvpMove}
          onSendMove={(turn, moveIndex) => {
            p2pRoomRef.current?.send({
              type: 'quime_pvp_move',
              fromPeerId: p2pRoomRef.current.peerId,
              toPeerId: activePvp.opponentPeerId,
              turn,
              moveIndex,
            });
          }}
          onFinish={(won) => {
            if (won) {
              handleUpdateEconomy((eco) => ({ ...eco, coins: eco.coins + 250 }));
              onNotify(`Vitória no PvP contra ${activePvp.opponentName}! +250 Q$!`);
            }
            setActivePvp(null);
            setIncomingPvpMove(null);
          }}
        />
      )}

      {/* Starter Picker Modal */}
      {showStarterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-pink-500/40 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-base font-bold text-white">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <span>Escolha seu Pokémon Inicial em Quimê!</span>
            </div>
            <p className="text-xs text-slate-300">
              Ele vai andar atrás de você por toda a cidade e interiores, e lutar ao seu lado nas zonas selvagens!
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {STARTERS.map((id) => {
                const sp = SPECIES_BY_ID.get(id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      const starter = createPocketMonster(id, 5);
                      const nextPocket: QuimePocketSave = {
                        ...savedQuime.pocket,
                        starterChosen: true,
                        party: [starter],
                        followerUid: starter.uid,
                        seenIds: Array.from(new Set([...savedQuime.pocket.seenIds, id])),
                        caughtIds: Array.from(new Set([...savedQuime.pocket.caughtIds, id])),
                      };
                      persistQuime({ pocket: nextPocket });
                      setShowStarterModal(false);
                      onNotify(`${sp.name} entrou para sua equipe e agora te segue em Quimê!`);
                      if (pendingWildEncounter) {
                        setActiveBattle(pendingWildEncounter);
                        setPendingWildEncounter(null);
                      }
                    }}
                    className="p-3 rounded-xl bg-slate-950 hover:bg-pink-500/20 border border-white/10 hover:border-pink-400 flex flex-col items-center gap-2 transition-colors"
                  >
                    <img
                      src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${sp.dexNumber}.png`}
                      alt={sp.name}
                      className="w-14 h-14 object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <span className="text-xs font-bold text-white">{sp.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fast Travel / Voo Modal */}
      {showTeleportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
          <div className="w-full max-w-md rounded-2xl border border-sky-500/40 bg-slate-900 shadow-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-slate-950">
              <div className="flex items-center gap-2 text-sm font-bold text-sky-200">
                <Plane className="w-4 h-4 text-sky-400" />
                <span>Viagem Rápida · Voo de Quimê</span>
              </div>
              <button
                type="button"
                onClick={() => setShowTeleportModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2">
              {QUIME_TELEPORT_SPOTS.map((tp) => (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => {
                    setActiveInteriorId(null);
                    setPlayerX(tp.x);
                    setPlayerY(tp.y);
                    setPlayerTrail([{ x: tp.x, y: tp.y + 1, dir: 'down' }]);
                    persistQuime({ playerX: tp.x, playerY: tp.y, facing: 'down' });
                    setShowTeleportModal(false);
                    onNotify(`Voou para ${tp.label}!`);
                  }}
                  className="w-full p-2.5 rounded-xl border border-white/10 bg-slate-950 hover:border-sky-400/60 flex items-center justify-between text-xs font-bold text-white cursor-pointer"
                >
                  <span>{tp.label}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px]" style={{ backgroundColor: `${tp.color}28`, color: tp.color }}>
                    Ir
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Avatar Customizer Modal */}
      {showAvatarModal && (
        <QuimeAvatarCustomizerModal
          initialAvatar={savedQuime.avatar}
          economy={economy}
          onUpdateEconomy={handleUpdateEconomy}
          onNotify={onNotify}
          onSave={(nextAvatar: QuimeAvatarConfig) => {
            persistQuime({ avatar: nextAvatar });
            setShowAvatarModal(false);
            setPlayerEmote({ symbol: '✨', expiresAt: Date.now() + 2000 });
            onNotify('Visual do seu personagem atualizado!');
          }}
          onClose={() => setShowAvatarModal(false)}
        />
      )}

      {/* Arcade Prize Shop Modal */}
      {showArcadeShop && (
        <QuimeArcadeShopModal
          economy={economy}
          onUpdateEconomy={handleUpdateEconomy}
          onNotify={onNotify}
          onClose={() => setShowArcadeShop(false)}
        />
      )}

      {/* Pizzeria Cantina Shop Modal */}
      {showPizzeriaShop && (
        <QuimePizzeriaShopModal
          economy={economy}
          onUpdateEconomy={handleUpdateEconomy}
          onNotify={onNotify}
          onClose={() => setShowPizzeriaShop(false)}
        />
      )}

      {/* Poké Sabor Menu Modal (Party / Box / Pokédex / Shop) */}
      {pokeMenuTab && (
        <QuimePokeMenuModal
          initialTab={pokeMenuTab}
          pocket={savedQuime.pocket}
          economy={economy}
          onUpdatePocket={(nextPocket) => persistQuime({ pocket: nextPocket })}
          onUpdateEconomy={handleUpdateEconomy}
          onNotify={onNotify}
          onClose={() => setPokeMenuTab(null)}
        />
      )}

      {/* Poké Sabor Battle Modal (Wild, Gym Trainers & OC Trainers!) */}
      {activeBattle && (
        <QuimePokeBattleModal
          pocket={savedQuime.pocket}
          encounter={activeBattle}
          onFinishBattle={({ pocket: nextPocket, outcome, summaryMessage }) => {
            if (outcome === 'defeat') {
              const healed = healAllPartyAtCenter(nextPocket.party);
              persistQuime({
                pocket: { ...nextPocket, party: healed },
                playerX: 36,
                playerY: 21,
                facing: 'down',
              });
              setActiveInteriorId(null);
              setPlayerX(36);
              setPlayerY(21);
              setPlayerTrail([{ x: 36, y: 20, dir: 'down' }]);
              setMultiPhaseEncounter(null);
            } else {
              persistQuime({ pocket: nextPocket });
              if (outcome === 'victory' && multiPhaseEncounter && multiPhaseEncounter.phase === 1) {
                setMultiPhaseEncounter({ ...multiPhaseEncounter, phase: 2 });
              } else {
                setMultiPhaseEncounter(null);
              }
            }
            setActiveBattle(null);
            onNotify(summaryMessage);
          }}
        />
      )}

      {/* Phase 2: Legendary Soul Battle (Deltarune-style) */}
      {multiPhaseEncounter?.kind === 'legendary' &&
        multiPhaseEncounter.phase === 2 &&
        multiPhaseEncounter.shrine &&
        !activeBattle && (
          <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col p-2 sm:p-4 overflow-y-auto">
            <div className="max-w-3xl w-full mx-auto flex-1 flex flex-col justify-center">
              <div className="mb-2 flex items-center justify-between text-xs text-purple-200 font-bold px-2">
                <span>
                  Fase 2/3 · Batalha de Alma contra {multiPhaseEncounter.shrine.name}
                </span>
                <button
                  type="button"
                  onClick={() => setMultiPhaseEncounter(null)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
                >
                  Recuar
                </button>
              </div>
              <SoulBattleGamePanel
                wins={0}
                onNotify={onNotify}
                playerAvatar={savedQuime.avatar}
                heroParty={buildSoulHeroParty()}
                customEnemies={buildLegendarySoulEnemies(multiPhaseEncounter.shrine)}
                worldEncounter={{
                  id: multiPhaseEncounter.shrine.id,
                  name: multiPhaseEncounter.shrine.name,
                  subtitle: `Fase 2/3 · Alma de ${multiPhaseEncounter.shrine.name}`,
                  accentColor: multiPhaseEncounter.shrine.auraColor,
                  hp: 150 + multiPhaseEncounter.shrine.level * 2,
                }}
                onWin={() => {
                  const sh = multiPhaseEncounter.shrine!;
                  const bossMon = createPocketMonster(sh.speciesId, sh.level, false);
                  setMultiPhaseEncounter({ kind: 'legendary', phase: 3, shrine: sh });
                  setActiveBattle({
                    kind: 'wild',
                    isLegendary: true,
                    auraColor: sh.auraColor,
                    phaseLabel: 'Fase 3/3 · Forma Desperta (Capturável!)',
                    rewardCoins: sh.rewardCoins,
                    intro: `[Fase 3/3] ${sh.name} está vulnerável! Hora do duelo final e captura!`,
                    enemyParty: [bossMon],
                  });
                }}
                onDefeat={() => {
                  setMultiPhaseEncounter(null);
                  onNotify('Sua equipe recuou da Batalha de Alma!');
                }}
                onExit={() => setMultiPhaseEncounter(null)}
              />
            </div>
          </div>
        )}

      {/* Phase 2: Gym Leader FNF Rhythm Battle */}
      {multiPhaseEncounter?.kind === 'gym' &&
        multiPhaseEncounter.phase === 2 &&
        multiPhaseEncounter.trainer &&
        !activeBattle && (
          <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col p-2 sm:p-4 overflow-y-auto">
            <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col justify-center">
              <div className="mb-2 flex items-center justify-between text-xs text-pink-200 font-bold px-2">
                <span>
                  Fase 2/3 · Duelo Musical FNF contra {multiPhaseEncounter.trainer.name}
                </span>
                <button
                  type="button"
                  onClick={() => setMultiPhaseEncounter(null)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
                >
                  Recuar
                </button>
              </div>
              <FnfGamePanel
                bestScore={0}
                onSaveBest={() => {}}
                onNotify={onNotify}
                playerAvatar={savedQuime.avatar}
                worldOpponent={{
                  id: multiPhaseEncounter.trainer.id,
                  name: multiPhaseEncounter.trainer.name,
                  title: multiPhaseEncounter.trainer.badgeName || 'Líder de Ginásio',
                  accentColor: '#EC4899',
                  difficulty: 'normal',
                  avatar: {
                    ...DEFAULT_QUIME_AVATAR,
                    trainerName: multiPhaseEncounter.trainer.name,
                    shirtColor: '#EC4899',
                    hairColor: '#38BDF8',
                  },
                }}
                onSongComplete={(won) => {
                  if (!won) return;
                  const tr = multiPhaseEncounter.trainer!;
                  setMultiPhaseEncounter({ kind: 'gym', phase: 3, trainer: tr });
                  setActiveBattle({
                    kind: 'trainer',
                    trainerId: tr.id,
                    trainerName: tr.name,
                    badgeName: tr.badgeName,
                    rewardCoins: tr.rewardCoins,
                    phaseLabel: 'Fase 3/3 · Batalha Final pela Insígnia!',
                    intro: `[Fase 3/3] Ritmo aprovado! Agora derrote a equipe completa de ${tr.name}!`,
                    enemyParty: tr.party.map((p) => createPocketMonster(p.speciesId, p.level)),
                  });
                }}
                onExit={() => setMultiPhaseEncounter(null)}
              />
            </div>
          </div>
        )}
    </div>
  );
}
