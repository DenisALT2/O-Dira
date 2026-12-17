import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Bot,
  Compass,
  DoorOpen,
  HeartPulse,
  KeyRound,
  Map as MapIcon,
  MessageCircle,
  Moon,
  Palette,
  Send,
  Sparkles,
  Sun,
  Sunset,
  Wifi,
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
import {
  getGemmaStatus,
  getLocalGemmaApiKey,
  getPreferredGemmaModel,
  setLocalGemmaApiKey,
  setPreferredGemmaModel,
  subscribeGemmaStatus,
  testGemmaConnection,
  type GemmaConnectionTestResult,
  type GemmaStatusSnapshot,
} from '../../../services/gemmaCityAi';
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

function getNpcQuickSuggestions(npc: QuimeNpcRuntime): string[] {
  const id = npc.config.id;
  if (id === 'prof_carvalho') {
    return ['Onde encontro Pokémon raros?', 'Como está o Bosque Esmeralda?', 'Dicas para capturar?'];
  }
  if (id === 'chef_chica') {
    return ['Qual o sabor de hoje?', 'Como é trabalhar até as 6AM?', 'Alguma dica na cidade?'];
  }
  if (id === 'mestre_kaio') {
    return ['Qual sua estratégia favorita?', 'Vamos jogar Xadrez?', 'Como vencer no Arkanyamon?'];
  }
  if (id === 'dj_mel') {
    return ['Qual a batida de hoje?', 'Dicas para o Clube FNF?', 'Conhece as Ruínas?'];
  }
  if (id === 'guarda_ze') {
    return ['Algum suspeito hoje?', 'Como funciona a Portaria?', 'Tudo seguro na praça?'];
  }
  return ['O que acha das cores daqui?', 'Onde fica o Estúdio Visual?', 'Novidades em Quimê?'];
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

  // Gemma live status & quick config popover
  const [gemmaStatus, setGemmaStatus] = useState<GemmaStatusSnapshot>(() => getGemmaStatus());
  const [showAiPopover, setShowAiPopover] = useState(false);
  const [keyDraft, setKeyDraft] = useState(() => getLocalGemmaApiKey());
  const [modelDraft, setModelDraft] = useState(() => getPreferredGemmaModel());
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<GemmaConnectionTestResult | null>(null);

  useEffect(() => subscribeGemmaStatus(setGemmaStatus), []);

  // NPC RPG Dialogue Box state
  const [chatNpcId, setChatNpcId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatHistory, setChatHistory] = useState<
    Array<{ sender: string; text: string; source?: 'gemma' | 'offline'; model?: string }>
  >([]);

  const stepsSinceEncounterRef = useRef(0);
  const pendingBattleAfterStarterRef = useRef(false);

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

  // Autonomous AI NPC simulation tick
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
        setPocket({
          ...currentPocket,
          seenIds: [...currentPocket.seenIds, pickedId],
        });
      }
    },
    []
  );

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
      (s) =>
        (s.x === playerX && s.y === playerY) ||
        (Math.abs(s.doorX - playerX) <= 1 && Math.abs(s.doorY - playerY) <= 1)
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

  const sendMessageToNpc = useCallback(
    async (targetNpc: QuimeNpcRuntime, rawText: string) => {
      if (chatSending) return;
      const msg = rawText.trim() || 'Olá, como estão as coisas por aqui?';
      const playerLabel = avatar.trainerName || 'Você';

      const prevTurns = chatHistory.map((h) => ({
        role: (h.sender === playerLabel ? 'user' : 'model') as 'user' | 'model',
        text: h.text,
      }));

      setChatInput('');
      setChatHistory((prev) => [...prev, { sender: playerLabel, text: msg }]);
      setChatSending(true);

      const loc = getLocationLabelAt(playerX, playerY);
      const res = await talkToNpc(
        targetNpc,
        avatar.trainerName || 'Viajante',
        msg,
        loc,
        dayPhase,
        prevTurns
      );

      const updatedNpcs = npcs.map((n) => (n.config.id === res.npc.config.id ? res.npc : n));
      setNpcs(updatedNpcs);
      setChatHistory((prev) => [
        ...prev,
        { sender: res.npc.config.name, text: res.reply, source: res.source, model: res.model },
      ]);
      setChatSending(false);
      persistQuime(avatar, playerX, playerY, facing, pocket, updatedNpcs);
    },
    [avatar, chatHistory, chatSending, dayPhase, facing, npcs, persistQuime, playerX, playerY, pocket]
  );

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
      setChatHistory([]);
      setChatSending(true);
      const loc = getLocationLabelAt(playerX, playerY);
      void talkToNpc(
        target,
        avatar.trainerName || 'Viajante',
        'Olá! Acabei de chegar por aqui.',
        loc,
        dayPhase
      ).then((res) => {
        setNpcs((curr) => curr.map((n) => (n.config.id === res.npc.config.id ? res.npc : n)));
        setChatHistory([
          { sender: res.npc.config.name, text: res.reply, source: res.source, model: res.model },
        ]);
        setChatSending(false);
      });
    }
  }, [
    nearbyContext,
    avatar,
    pocket,
    npcs,
    playerX,
    playerY,
    facing,
    dayPhase,
    onEnterGame,
    onNotify,
    persistQuime,
  ]);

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

  const statusMeta = useMemo(() => {
    switch (gemmaStatus.state) {
      case 'online':
        return {
          label: 'IA Online (Gemma)',
          cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
          dot: 'bg-emerald-400',
          tooltip: `Conectado via ${gemmaStatus.model ?? 'gemma-4-26b-a4b-it'}`,
        };
      case 'idle':
        return {
          label: 'IA Pronta (Gemma)',
          cls: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
          dot: 'bg-sky-400',
          tooltip: `Chave configurada (${gemmaStatus.model ?? 'gemma-4-26b-a4b-it'})`,
        };
      case 'error':
        return {
          label: `Erro API (${gemmaStatus.lastHttpStatus || 'Rede'})`,
          cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
          dot: 'bg-rose-400',
          tooltip: gemmaStatus.lastErrorMessage || 'Falha ao consultar a API Gemma.',
        };
      case 'disabled':
        return {
          label: 'IA Desativada',
          cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
          dot: 'bg-amber-400',
          tooltip: 'Reative em Configurações > IA ou clique para revisar.',
        };
      default:
        return {
          label: 'Sem Chave (Modo Local)',
          cls: 'border-slate-500/40 bg-slate-800/80 text-slate-300',
          dot: 'bg-slate-400',
          tooltip: 'Clique para colar sua chave gratuita da Gemini/Gemma API.',
        };
    }
  }, [gemmaStatus]);

  return (
    <div className="relative flex flex-col h-full w-full overflow-hidden bg-[#142419]">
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
          {/* Live Gemma Status Pill */}
          <button
            type="button"
            onClick={() => {
              setKeyDraft(getLocalGemmaApiKey());
              setModelDraft(getPreferredGemmaModel());
              setTestResult(null);
              setShowAiPopover((v) => !v);
            }}
            title={statusMeta.tooltip}
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${statusMeta.cls}`}
          >
            <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
            <Bot className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">{statusMeta.label}</span>
          </button>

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
            chatNpcId !== null ||
            showAiPopover
          }
          onMoveDir={handleMoveDir}
          onInteract={handleInteract}
        />

        {/* Quick Gemma Key & Diagnostic Popover */}
        {showAiPopover && (
          <div className="absolute top-2 right-2 z-40 w-80 max-w-[92vw] rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-md shadow-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--cg-ink)]">
                <KeyRound className="w-3.5 h-3.5 text-[#EC4899]" />
                <span>Gemma API (NPCs de Quimê)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAiPopover(false)}
                className="p-1 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-[var(--cg-ink-muted)] leading-snug">
              Status: <strong className="text-[var(--cg-ink)]">{statusMeta.label}</strong>
              {gemmaStatus.model ? ` · Modelo: ${gemmaStatus.model}` : ''}
              {gemmaStatus.lastErrorMessage ? ` — ${gemmaStatus.lastErrorMessage}` : ''}
            </p>
            <input
              type="password"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="Cole sua chave Gemini/Gemma (AIza...)"
              autoComplete="off"
              spellCheck={false}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs text-[var(--cg-ink)] focus:outline-none focus:border-[#EC4899]"
            />
            <select
              value={modelDraft}
              onChange={(e) => {
                const next = e.target.value;
                setModelDraft(next);
                setPreferredGemmaModel(next);
              }}
              aria-label="Selecionar modelo de IA"
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs text-[var(--cg-ink)] focus:outline-none focus:border-[#EC4899]"
            >
              <option value="">Automático — melhor Gemma disponível</option>
              {gemmaStatus.availableModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} {m.isGemma ? '(Gemma)' : '(Gemini)'}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setLocalGemmaApiKey(keyDraft);
                  setPreferredGemmaModel(modelDraft);
                  setTestResult(null);
                  onNotify(keyDraft.trim() ? 'Chave Gemma salva localmente!' : 'Chave Gemma removida.');
                }}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#EC4899] text-white text-xs font-bold hover:brightness-110 cursor-pointer"
              >
                Salvar Chave
              </button>
              <button
                type="button"
                disabled={testingKey || !keyDraft.trim()}
                onClick={async () => {
                  setLocalGemmaApiKey(keyDraft);
                  setPreferredGemmaModel(modelDraft);
                  setTestingKey(true);
                  const res = await testGemmaConnection(keyDraft, modelDraft);
                  setTestResult(res);
                  setTestingKey(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs font-semibold text-[var(--cg-ink)] disabled:opacity-50 cursor-pointer"
              >
                <Wifi className="w-3.5 h-3.5" />
                {testingKey ? 'Testando...' : 'Testar'}
              </button>
            </div>
            {testResult && (
              <div
                className={`p-2 rounded-lg text-[11px] border ${
                  testResult.ok
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                }`}
              >
                {testResult.message}
              </div>
            )}
          </div>
        )}

        {/* Quick Directory Drawer (12 buildings + Plaza) */}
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
                  setPlayerX(21);
                  setPlayerY(15);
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
                Estabelecimentos (12 Jogos)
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

        {/* Modern RPG Footer Dialogue Box */}
        {activeChatNpc && (
          <div className="absolute bottom-3 left-3 right-3 mx-auto max-w-2xl z-40 rounded-2xl border-2 border-[#EC4899]/60 bg-slate-950/95 backdrop-blur-md shadow-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/10 bg-slate-900/90">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-slate-800 border border-white/15 flex items-center justify-center shrink-0">
                  <QuimeAvatarSvg avatar={activeChatNpc.config.avatar} size={32} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {activeChatNpc.config.name}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">
                    {activeChatNpc.config.role} · Afinidade {activeChatNpc.affinity}%
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    gemmaStatus.state === 'online' || gemmaStatus.state === 'idle'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-slate-800 text-slate-300 border border-white/10'
                  }`}
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  {gemmaStatus.state === 'online' || gemmaStatus.state === 'idle'
                    ? gemmaStatus.model ?? 'Gemma'
                    : 'Modo Local'}
                </span>
                <button
                  type="button"
                  onClick={() => setChatNpcId(null)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Fechar diálogo"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="max-h-40 overflow-y-auto p-3 space-y-2 text-xs">
              {chatHistory.map((msg, i) => (
                <div
                  key={i}
                  className={`px-3 py-2 rounded-xl leading-relaxed ${
                    msg.sender === (avatar.trainerName || 'Você')
                      ? 'bg-[#EC4899]/20 border border-[#EC4899]/35 text-pink-50 ml-8'
                      : 'bg-slate-900 border border-white/10 text-slate-100 mr-8'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 mb-0.5">
                    <span>{msg.sender}</span>
                    {msg.source && (
                      <span className="text-[9px] text-emerald-300/90">
                        {msg.source === 'gemma' ? msg.model ?? 'Gemma' : 'Offline'}
                      </span>
                    )}
                  </div>
                  <div>{msg.text}</div>
                </div>
              ))}
              {chatSending && (
                <div className="px-3 py-1.5 rounded-xl bg-slate-900/70 border border-white/10 text-slate-400 mr-12 italic text-[11px]">
                  {activeChatNpc.config.name} está pensando...
                </div>
              )}
            </div>

            {/* Quick Reply Chips */}
            <div className="px-3 pb-1.5 flex flex-wrap gap-1.5">
              {getNpcQuickSuggestions(activeChatNpc).map((sug) => (
                <button
                  key={sug}
                  type="button"
                  disabled={chatSending}
                  onClick={() => void sendMessageToNpc(activeChatNpc, sug)}
                  className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-[#EC4899]/30 border border-white/10 text-[10px] text-slate-200 disabled:opacity-50 cursor-pointer transition"
                >
                  {sug}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessageToNpc(activeChatNpc, chatInput);
              }}
              className="p-2 border-t border-white/10 bg-slate-900/70 flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Responder para ${activeChatNpc.config.name}...`}
                className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none px-1"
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
              nextX = 21;
              nextY = 15;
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
