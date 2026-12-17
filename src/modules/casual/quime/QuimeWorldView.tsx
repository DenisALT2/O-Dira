import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Compass,
  DoorOpen,
  HeartPulse,
  Map as MapIcon,
  MessageCircle,
  Moon,
  Palette,
  Send,
  Sparkles,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import type {
  CasualGameId,
  CasualWorkspaceData,
  QuimeAvatarConfig,
  QuimeNpcMemorySave,
  QuimePocketSave,
  QuimeSaveData,
} from '../../../core/types/vault';
import {
  chooseQuimeStarter,
  createInitialQuimePocketSave,
  createPocketMonster,
  healAllPartyAtCenter,
} from '../../../shared/utils/pokeredEngine';
import { hasLocalGemmaApiKey } from '../../../services/gemmaCityAi';
import {
  QUIME_BUILDINGS,
  QUIME_GROUND_ITEMS,
  QUIME_SERVICE_SPOTS,
  QUIME_SPAWN,
  QUIME_TRAINERS,
  QUIME_WILD_ZONES,
  getBuildingAtDoor,
  getLocationLabelAt,
  getWildZoneAt,
  isQuimeTileWalkable,
} from './quimeMapData';
import { DEFAULT_QUIME_AVATAR, QuimeAvatarSvg } from './QuimeAvatarSvg';
import { QuimeAvatarCustomizerModal } from './QuimeAvatarCustomizerModal';
import { QuimeWorldRenderer, type QuimeDayPhase, type QuimeNpcRenderItem } from './QuimeWorldRenderer';
import {
  QuimePokeBattleModal,
  QuimeStarterPickerModal,
  type ActiveBattleEncounter,
} from './QuimePokeBattleModal';
import { QuimePokeMenuModal } from './QuimePokeMenuModal';
import {
  createInitialNpcStates,
  stepNpcsTick,
  talkToNpc,
  type QuimeNpcRuntime,
} from './quimeNpcEngine';
import { casualSfx } from '../../../shared/utils/casualAudio';

interface QuimeWorldViewProps {
  data: CasualWorkspaceData;
  onUpdateCasual: (updater: (prev: CasualWorkspaceData) => CasualWorkspaceData) => void;
  onEnterGame: (gameId: CasualGameId) => void;
  onNotify: (msg: string) => void;
}

function buildDefaultQuimeSave(existing?: QuimeSaveData): QuimeSaveData {
  return {
    avatar: existing?.avatar ?? DEFAULT_QUIME_AVATAR,
    playerX: existing?.playerX ?? QUIME_SPAWN.x,
    playerY: existing?.playerY ?? QUIME_SPAWN.y,
    facing: existing?.facing ?? 'down',
    pocket: existing?.pocket ?? createInitialQuimePocketSave(),
    npcMemories: existing?.npcMemories ?? {},
  };
}

export function QuimeWorldView({
  data,
  onUpdateCasual,
  onEnterGame,
  onNotify,
}: QuimeWorldViewProps) {
  const initial = useMemo(() => buildDefaultQuimeSave(data.quime), [data.quime]);

  const [avatar, setAvatar] = useState<QuimeAvatarConfig>(initial.avatar);
  const [playerX, setPlayerX] = useState<number>(initial.playerX);
  const [playerY, setPlayerY] = useState<number>(initial.playerY);
  const [facing, setFacing] = useState<'up' | 'down' | 'left' | 'right'>(initial.facing);
  const [walkStep, setWalkStep] = useState<0 | 1>(0);
  const [pocket, setPocket] = useState<QuimePocketSave>(initial.pocket);
  const [npcs, setNpcs] = useState<QuimeNpcRuntime[]>(() =>
    createInitialNpcStates(initial.npcMemories)
  );

  const [dayPhase, setDayPhase] = useState<QuimeDayPhase>('manha');

  useEffect(() => {
    if (!data.quime) return;
    setPlayerX(data.quime.playerX);
    setPlayerY(data.quime.playerY);
    setFacing(data.quime.facing || 'down');
  }, [data.quime?.playerX, data.quime?.playerY, data.quime?.facing]);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [pokeMenuTab, setPokeMenuTab] = useState<'party' | 'box' | 'pokedex' | 'shop' | null>(null);
  const [showDirectory, setShowDirectory] = useState(false);
  const [showStarterPicker, setShowStarterPicker] = useState(false);
  const [activeBattle, setActiveBattle] = useState<ActiveBattleEncounter | null>(null);

  // NPC Chat Drawer state
  const [chatNpcId, setChatNpcId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatHistory, setChatHistory] = useState<
    Array<{ sender: string; text: string; source?: 'gemma' | 'offline' }>
  >([]);

  const stepsSinceEncounterRef = useRef(0);
  const pendingBattleAfterStarterRef = useRef(false);

  // Persist Quimê state into the vault cleanly
  const persistQuime = useCallback(
    (
      nextAvatar: QuimeAvatarConfig,
      nextX: number,
      nextY: number,
      nextFacing: 'up' | 'down' | 'left' | 'right',
      nextPocket: QuimePocketSave,
      nextNpcs: QuimeNpcRuntime[]
    ) => {
      const npcMemories: Record<string, QuimeNpcMemorySave> = {};
      for (const npc of nextNpcs) {
        npcMemories[npc.config.id] = {
          npcId: npc.config.id,
          shortMemories: npc.shortMemories,
          longSummary: npc.longSummary,
          affinity: npc.affinity,
        };
      }
      onUpdateCasual((prev) => ({
        ...prev,
        highScores: {
          ...prev.highScores,
          pocketDexCaught: Math.max(
            prev.highScores.pocketDexCaught || 0,
            nextPocket.caughtIds.length
          ),
        },
        quime: {
          avatar: nextAvatar,
          playerX: nextX,
          playerY: nextY,
          facing: nextFacing,
          pocket: nextPocket,
          npcMemories,
        },
      }));
    },
    [onUpdateCasual]
  );

  // Autonomous AI NPC simulation tick (120ms interval, cleaned up on unmount)
  useEffect(() => {
    const hasModal =
      showAvatarModal || pokeMenuTab !== null || activeBattle !== null || showStarterPicker;
    if (hasModal) return;

    const timer = window.setInterval(() => {
      setNpcs((prev) =>
        stepNpcsTick(prev, { x: playerX, y: playerY }, isQuimeTileWalkable, 120, (npcId, patch) => {
          setNpcs((curr) =>
            curr.map((n) => (n.config.id === npcId ? { ...n, ...patch } : n))
          );
        })
      );
    }, 120);

    return () => window.clearInterval(timer);
  }, [playerX, playerY, showAvatarModal, pokeMenuTab, activeBattle, showStarterPicker]);

  const startWildEncounter = useCallback(
    (zoneId: string, currentPocket: QuimePocketSave) => {
      const zone = QUIME_WILD_ZONES.find((z) => z.id === zoneId) || QUIME_WILD_ZONES[0];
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
      const lv =
        zone.minLv + Math.floor(Math.random() * Math.max(1, zone.maxLv - zone.minLv + 1));
      const isShiny = Math.random() < 0.04;
      const wildMon = createPocketMonster(pickedId, lv, isShiny);
      casualSfx.zap();
      setActiveBattle({
        kind: 'wild',
        rewardCoins: lv * 6,
        intro: `Um ${wildMon.nickname} selvagem (Nv.${lv}) apareceu em ${zone.name}!`,
        enemyParty: [wildMon],
      });
      if (!currentPocket.seenIds.includes(pickedId)) {
        const nextPocket = {
          ...currentPocket,
          seenIds: [...currentPocket.seenIds, pickedId],
        };
        setPocket(nextPocket);
      }
    },
    []
  );

  // Move player & check wild grass / ground pickups
  const handleMoveDir = useCallback(
    (dir: 'up' | 'down' | 'left' | 'right') => {
      setFacing(dir);
      const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
      const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
      const nx = playerX + dx;
      const ny = playerY + dy;

      if (!isQuimeTileWalkable(nx, ny)) return;

      setPlayerX(nx);
      setPlayerY(ny);
      setWalkStep((prev) => (prev === 0 ? 1 : 0));

      // Check ground item pickup
      const itemOnTile = QUIME_GROUND_ITEMS.find(
        (it) => it.x === nx && it.y === ny && !pocket.collectedPickups.includes(it.id)
      );
      let workingPocket = pocket;
      if (itemOnTile) {
        casualSfx.match?.();
        workingPocket = {
          ...pocket,
          collectedPickups: [...pocket.collectedPickups, itemOnTile.id],
          inventory: {
            ...pocket.inventory,
            [itemOnTile.item]: pocket.inventory[itemOnTile.item] + itemOnTile.qty,
          },
        };
        setPocket(workingPocket);
        onNotify(`Você encontrou ${itemOnTile.label}!`);
        persistQuime(avatar, nx, ny, dir, workingPocket, npcs);
        return;
      }

      // Check tall grass encounter
      const zone = getWildZoneAt(nx, ny);
      if (zone) {
        stepsSinceEncounterRef.current += 1;
        if (stepsSinceEncounterRef.current >= 3 && Math.random() < 0.24) {
          stepsSinceEncounterRef.current = 0;
          if (!workingPocket.starterChosen || workingPocket.party.length === 0) {
            pendingBattleAfterStarterRef.current = true;
            setShowStarterPicker(true);
          } else {
            const hasAlive = workingPocket.party.some((m) => m.hp > 0);
            if (!hasAlive) {
              onNotify('Sua equipe está sem HP! Passe no Centro Poké na Praça Central.');
            } else {
              startWildEncounter(zone.id, workingPocket);
            }
          }
        }
      }
    },
    [playerX, playerY, pocket, avatar, npcs, onNotify, persistQuime, startWildEncounter]
  );

  // Determine nearest contextual interaction
  const nearbyContext = useMemo(() => {
    const building = getBuildingAtDoor(playerX, playerY);
    if (building) {
      return {
        type: 'door' as const,
        label: `Entrar: ${building.name}`,
        building,
      };
    }

    const service = QUIME_SERVICE_SPOTS.find(
      (s) => Math.abs(s.x - playerX) <= 1 && Math.abs(s.y - playerY) <= 1
    );
    if (service) {
      return {
        type: 'service' as const,
        label: service.label,
        service,
      };
    }

    const trainer = QUIME_TRAINERS.find(
      (t) =>
        Math.abs(t.x - playerX) <= 1 &&
        Math.abs(t.y - playerY) <= 1 &&
        !pocket.defeatedTrainers.includes(t.id)
    );
    if (trainer) {
      return {
        type: 'trainer' as const,
        label: `Desafiar ${trainer.name}`,
        trainer,
      };
    }

    const npc = npcs.find((n) => Math.hypot(n.x - playerX, n.y - playerY) <= 2.4);
    if (npc) {
      return {
        type: 'npc' as const,
        label: `Conversar com ${npc.config.name}`,
        npc,
      };
    }

    return null;
  }, [playerX, playerY, pocket.defeatedTrainers, npcs]);

  const handleInteract = useCallback(() => {
    if (!nearbyContext) return;

    if (nearbyContext.type === 'door') {
      const b = nearbyContext.building;
      setPlayerX(b.returnX);
      setPlayerY(b.returnY);
      setFacing('down');
      persistQuime(avatar, b.returnX, b.returnY, 'down', pocket, npcs);
      onEnterGame(b.id);
      return;
    }

    if (nearbyContext.type === 'service') {
      const s = nearbyContext.service;
      if (s.id === 'poke_center') {
        const healedParty = healAllPartyAtCenter(pocket.party);
        const nextPocket = { ...pocket, party: healedParty };
        setPocket(nextPocket);
        casualSfx.match?.();
        onNotify('Centro Poké: Equipe curada 100% e PP restaurado!');
        persistQuime(avatar, playerX, playerY, facing, nextPocket, npcs);
      } else if (s.id === 'avatar_studio') {
        setShowAvatarModal(true);
      } else if (s.id === 'poke_mart') {
        setPokeMenuTab('shop');
      }
      return;
    }

    if (nearbyContext.type === 'trainer') {
      if (!pocket.starterChosen || pocket.party.length === 0) {
        setShowStarterPicker(true);
        return;
      }
      const hasAlive = pocket.party.some((m) => m.hp > 0);
      if (!hasAlive) {
        onNotify('Cure seus Pokémon no Centro Poké antes de desafiar um treinador!');
        return;
      }
      const tr = nearbyContext.trainer;
      setActiveBattle({
        kind: 'trainer',
        trainerId: tr.id,
        trainerName: `${tr.title} ${tr.name}`,
        badgeName: tr.badgeName,
        rewardCoins: tr.rewardCoins,
        intro: tr.intro,
        enemyParty: tr.party.map((p) => createPocketMonster(p.speciesId, p.level)),
      });
      return;
    }

    if (nearbyContext.type === 'npc') {
      const target = nearbyContext.npc;
      setChatNpcId(target.config.id);
      setChatHistory([
        {
          sender: target.config.name,
          text:
            target.shortMemories[target.shortMemories.length - 1] ||
            `Olá, ${avatar.trainerName}! Tudo tranquilo por aqui em Quimê.`,
          source: 'offline',
        },
      ]);
    }
  }, [
    nearbyContext,
    avatar,
    pocket,
    npcs,
    playerX,
    playerY,
    facing,
    onEnterGame,
    onNotify,
    persistQuime,
  ]);

  const handleSendNpcMessage = async () => {
    if (!chatNpcId || chatSending) return;
    const npc = npcs.find((n) => n.config.id === chatNpcId);
    if (!npc) return;

    const msg = chatInput.trim() || 'Como estão as coisas em Quimê?';
    setChatInput('');
    setChatHistory((prev) => [...prev, { sender: avatar.trainerName || 'Você', text: msg }]);
    setChatSending(true);

    const loc = getLocationLabelAt(playerX, playerY);
    const res = await talkToNpc(npc, avatar.trainerName || 'Viajante', msg, loc);

    const updatedNpcs = npcs.map((n) => (n.config.id === res.npc.config.id ? res.npc : n));
    setNpcs(updatedNpcs);
    setChatHistory((prev) => [
      ...prev,
      { sender: res.npc.config.name, text: res.reply, source: res.source },
    ]);
    setChatSending(false);
    persistQuime(avatar, playerX, playerY, facing, pocket, updatedNpcs);
  };

  const renderNpcs: QuimeNpcRenderItem[] = useMemo(
    () =>
      npcs.map((n) => ({
        id: n.config.id,
        name: n.config.name,
        role: n.config.role,
        x: n.x,
        y: n.y,
        facing: n.facing,
        walkStep: n.walkStep,
        avatar: n.config.avatar,
        bubbleText: n.bubble?.text,
        bubbleIsAi: n.bubble?.source === 'gemma',
      })),
    [npcs]
  );

  const activeChatNpc = useMemo(
    () => npcs.find((n) => n.config.id === chatNpcId) || null,
    [npcs, chatNpcId]
  );

  const locationLabel = useMemo(() => getLocationLabelAt(playerX, playerY), [playerX, playerY]);

  return (
    <div className="relative flex flex-col h-full w-full overflow-hidden bg-[#0A1F14]">
      {/* Compact Single-Line Overworld HUD */}
      <div className="h-11 px-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setShowAvatarModal(true)}
            title="Customizar Avatar"
            className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[#EC4899]/60 cursor-pointer shrink-0"
          >
            <QuimeAvatarSvg avatar={avatar} size={20} />
            <span className="text-xs font-bold text-[var(--cg-ink)] truncate max-w-[90px]">
              {avatar.trainerName}
            </span>
          </button>

          <div className="hidden sm:flex items-center gap-1.5 text-xs text-[var(--cg-ink-muted)] truncate">
            <Compass className="w-3.5 h-3.5 text-[#EC4899] shrink-0" />
            <span className="truncate">{locationLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (!pocket.starterChosen) setShowStarterPicker(true);
              else setPokeMenuTab('party');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs font-semibold text-[var(--cg-ink)] hover:border-[#EC4899]/60 cursor-pointer"
          >
            <Backpack className="w-3.5 h-3.5 text-[#EC4899]" />
            <span className="hidden sm:inline">Poké Sabor</span>
            <span className="font-mono text-[10px] text-[var(--cg-ink-muted)]">
              {pocket.caughtIds.length}/151
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowAvatarModal(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
            title="Estúdio de Avatar"
          >
            <Palette className="w-3.5 h-3.5 text-[#EC4899]" />
          </button>

          <button
            type="button"
            onClick={() =>
              setDayPhase((prev) =>
                prev === 'manha' ? 'tarde' : prev === 'tarde' ? 'noite' : 'manha'
              )
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
            title={`Ciclo atual: ${dayPhase}`}
          >
            {dayPhase === 'manha' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : dayPhase === 'tarde' ? (
              <Sunset className="w-3.5 h-3.5 text-orange-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-sky-300" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowDirectory((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
              showDirectory
                ? 'border-[#EC4899] bg-[#EC4899] text-white'
                : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)]'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Portas ({QUIME_BUILDINGS.length})</span>
          </button>
        </div>
      </div>

      {/* Main 2D Overworld */}
      <div className="relative flex-1 min-h-0">
        <QuimeWorldRenderer
          playerX={playerX}
          playerY={playerY}
          facing={facing}
          walkStep={walkStep}
          avatar={avatar}
          npcs={renderNpcs}
          collectedPickups={pocket.collectedPickups}
          defeatedTrainers={pocket.defeatedTrainers}
          dayPhase={dayPhase}
          interactionLabel={nearbyContext?.label ?? null}
          disabledInput={
            showAvatarModal ||
            pokeMenuTab !== null ||
            activeBattle !== null ||
            showStarterPicker ||
            chatNpcId !== null
          }
          onMoveDir={handleMoveDir}
          onInteract={handleInteract}
        />

        {/* Quick Directory Drawer (all 14 doors + wild zones) */}
        {showDirectory && (
          <div className="absolute top-2 right-2 bottom-2 w-72 max-w-[90vw] z-30 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-md shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--cg-border)]">
              <span className="text-xs font-bold text-[var(--cg-ink)]">
                Mapa Rápido de Quimê
              </span>
              <button
                type="button"
                onClick={() => setShowDirectory(false)}
                className="p-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--cg-ink-muted)] px-1">
                Praça & Poké Sabor
              </div>
              <button
                type="button"
                onClick={() => {
                  setPlayerX(20);
                  setPlayerY(16);
                  setShowDirectory(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--cg-surface-soft)] hover:border-[#EC4899]/50 border border-[var(--cg-border)] text-left text-xs cursor-pointer"
              >
                <HeartPulse className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span className="truncate font-semibold text-[var(--cg-ink)]">
                  Centro Poké & Praça
                </span>
              </button>

              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--cg-ink-muted)] px-1 pt-1">
                Estabelecimentos (14 Jogos)
              </div>
              <div className="space-y-1">
                {QUIME_BUILDINGS.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPlayerX(b.returnX);
                        setPlayerY(b.returnY);
                        setFacing('up');
                        setShowDirectory(false);
                      }}
                      className="flex-1 text-left truncate font-medium text-[var(--cg-ink)] hover:text-[#EC4899] cursor-pointer"
                      title={`Ir até a porta de ${b.name}`}
                    >
                      {b.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlayerX(b.returnX);
                        setPlayerY(b.returnY);
                        persistQuime(avatar, b.returnX, b.returnY, 'down', pocket, npcs);
                        onEnterGame(b.id);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EC4899]/20 text-[#F472B6] hover:bg-[#EC4899] hover:text-white text-[10px] font-bold cursor-pointer"
                    >
                      <DoorOpen className="w-3 h-3" />
                      Entrar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Interactive NPC Dialogue Drawer */}
        {activeChatNpc && (
          <div className="absolute bottom-3 right-3 left-3 sm:left-auto sm:w-96 z-40 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-md shadow-2xl overflow-hidden flex flex-col max-h-[65vh]">
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)]">
              <div className="flex items-center gap-2 min-w-0">
                <QuimeAvatarSvg avatar={activeChatNpc.config.avatar} size={24} />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--cg-ink)] truncate">
                    {activeChatNpc.config.name}
                  </div>
                  <div className="text-[10px] text-[var(--cg-ink-muted)] truncate">
                    {activeChatNpc.config.role} · Afinidade {activeChatNpc.affinity}%
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                    hasLocalGemmaApiKey()
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {hasLocalGemmaApiKey() ? 'Gemma IA' : 'Modo Offline'}
                </span>
                <button
                  type="button"
                  onClick={() => setChatNpcId(null)}
                  className="p-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
              {chatHistory.map((msg, i) => (
                <div
                  key={i}
                  className={`p-2 rounded-xl ${
                    msg.sender === (avatar.trainerName || 'Você')
                      ? 'bg-[#EC4899]/20 border border-[#EC4899]/30 ml-6'
                      : 'bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] mr-6'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold text-[var(--cg-ink-muted)] mb-0.5">
                    <span>{msg.sender}</span>
                    {msg.source && (
                      <span className="inline-flex items-center gap-0.5">
                        <Sparkles className="w-2.5 h-2.5 text-[#EC4899]" />
                        {msg.source === 'gemma' ? 'Gemma' : 'Local'}
                      </span>
                    )}
                  </div>
                  <div className="text-[var(--cg-ink)]">{msg.text}</div>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendNpcMessage();
              }}
              className="p-2 border-t border-[var(--cg-border)] flex items-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4 text-[var(--cg-ink-muted)] shrink-0 ml-1" />
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Falar com ${activeChatNpc.config.name}...`}
                className="flex-1 bg-transparent text-xs text-[var(--cg-ink)] focus:outline-none px-1"
              />
              <button
                type="submit"
                disabled={chatSending}
                className="px-3 py-1.5 rounded-xl bg-[#EC4899] text-white text-xs font-bold hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Modals */}
      {showAvatarModal && (
        <QuimeAvatarCustomizerModal
          initialAvatar={avatar}
          onSave={(nextAvatar) => {
            setAvatar(nextAvatar);
            setShowAvatarModal(false);
            persistQuime(nextAvatar, playerX, playerY, facing, pocket, npcs);
            onNotify('Avatar de Quimê salvo no cofre!');
          }}
          onClose={() => setShowAvatarModal(false)}
        />
      )}

      {showStarterPicker && (
        <QuimeStarterPickerModal
          onSelectStarter={(speciesId) => {
            const nextPocket = chooseQuimeStarter(pocket, speciesId);
            setPocket(nextPocket);
            setShowStarterPicker(false);
            casualSfx.match?.();
            onNotify('Parceiro inicial escolhido! Explore os gramados de Quimê.');
            persistQuime(avatar, playerX, playerY, facing, nextPocket, npcs);
            if (pendingBattleAfterStarterRef.current) {
              pendingBattleAfterStarterRef.current = false;
              const zone = getWildZoneAt(playerX, playerY);
              if (zone) startWildEncounter(zone.id, nextPocket);
            }
          }}
        />
      )}

      {pokeMenuTab && (
        <QuimePokeMenuModal
          initialTab={pokeMenuTab}
          pocket={pocket}
          onUpdatePocket={(nextPocket) => {
            setPocket(nextPocket);
            persistQuime(avatar, playerX, playerY, facing, nextPocket, npcs);
          }}
          onNotify={onNotify}
          onClose={() => setPokeMenuTab(null)}
        />
      )}

      {activeBattle && (
        <QuimePokeBattleModal
          pocket={pocket}
          encounter={activeBattle}
          onFinishBattle={({ pocket: nextPocket, outcome, summaryMessage }) => {
            let finalPocket = nextPocket;
            let nextX = playerX;
            let nextY = playerY;
            if (outcome === 'defeat') {
              finalPocket = {
                ...nextPocket,
                party: healAllPartyAtCenter(nextPocket.party),
              };
              nextX = 20;
              nextY = 16;
              setPlayerX(nextX);
              setPlayerY(nextY);
            }
            setPocket(finalPocket);
            setActiveBattle(null);
            onNotify(summaryMessage);
            persistQuime(avatar, nextX, nextY, facing, finalPocket, npcs);
          }}
        />
      )}
    </div>
  );
}
