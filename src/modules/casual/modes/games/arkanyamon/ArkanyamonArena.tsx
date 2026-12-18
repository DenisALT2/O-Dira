import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { sanitizeAssetUrl } from '../../../../../services/storageService';
import {
  ArrowRightLeft,
  Bot,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  RotateCcw,
  ScrollText,
  Settings,
  Shield,
  Skull,
  Sparkles,
  Swords,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { isCustomArkSfx, playArkSynthSfx } from './arkSfx';
import { GameAiToggle } from '../../../shared/GameAiToggle';
import type {
  ArkAccount,
  ArkanyamonWorkspaceData,
  ArkCard,
  ArkEssenceId,
  ArkSupportId,
} from '../../../../../core/types/vault';
import {
  ARK_ABILITY_TYPE_SHORT,
  ARK_ARENA_COLORS,
  ARK_CARD_BACK_IMG,
  ARK_ESSENCES,
  ARK_ESSENCE_MAP,
  ARK_GALAXY_BG_IMG,
  ARK_MAX_DECK,
  ARK_SOUNDS,
  ARK_SUPPORTS,
  ARK_TITLE_LOGO_IMG,
  ARK_TRAY_COLORS,
  ARK_TRAY_DEFAULT,
  migrateLegacyEssenceId,
  resolveCardBattleStats,
  safeHexColor,
  suggestEssencesForCards,
} from '../../../../../core/data/arkanyamonCatalog';
import {
  accountToBattleProfile,
  canPayCost,
  cloneBattleState,
  countRemainingCards,
  createBattleState,
  drawBattleItems,
  drawDeck3,
  executeAttack,
  executeSupport,
  getMaxCharge,
  instantiateBattleCard,
  isAbilityReady,
  passTurn,
  swapActiveCardInTurn,
  useAbility,
  checkMandatoryTurn,
  type BattleFloatingText,
  type BattlePlayerNum,
  type BattleState,
} from '../../../../../shared/utils/arkanyamonEngine';
import { CardBackSlot, EssenceGlyphOrb, SpecialistCard } from './SpecialistCard';
import { generateAiJson, useAiAvailability } from '../../../../../services/aiService';
import { parseArkBotDecisionJson } from '../../../../../shared/utils/aiJsonLogic';
import { AccessibleTooltip } from '../../../../../shared/ui';

interface ElementalBurst {
  id: number;
  color: string;
  secondary: string;
  kind: 'atk' | 'heal' | 'shield' | 'ko';
  particles: Array<{ angle: number; dist: number; size: number }>;
}

interface SideFx {
  anim: '' | 'ark-anim-avanco-dir' | 'ark-anim-avanco-esq' | 'ark-anim-dano';
  floating: BattleFloatingText | null;
  aura: '' | 'essys' | 'medo' | 'hannya' | 'hugo' | 'monah';
  supportImg: string | null;
  burst: ElementalBurst | null;
}

interface ArkanyamonArenaProps {
  data: ArkanyamonWorkspaceData;
  onUpdateData: (updater: (prev: ArkanyamonWorkspaceData) => ArkanyamonWorkspaceData) => void;
  onOpenDecks: () => void;
  onOpenAccounts: () => void;
  onImportOfficials: () => void;
  onQuickAutoDeck: (accountId: string) => void;
  onNotify: (msg: string) => void;
  onMatchVictory?: () => void;
}

const EMPTY_FX: SideFx = { anim: '', floating: null, aura: '', supportImg: null, burst: null };

export function ArkanyamonArena({
  data,
  onUpdateData,
  onOpenDecks,
  onOpenAccounts,
  onImportOfficials,
  onQuickAutoDeck,
  onNotify,
  onMatchVictory,
}: ArkanyamonArenaProps) {
  const audioEnabled = data.audioEnabled !== false;
  const audioVolume = typeof data.audioVolume === 'number' ? data.audioVolume : 0.7;
  const arenaAccent = safeHexColor(data.arenaAccent, '#4a042e');

  const p1Account = useMemo(
    () =>
      data.accounts.find((a) => a.id === data.player1AccountId) ||
      data.accounts[0] ||
      null,
    [data.accounts, data.player1AccountId]
  );
  const p2Account = useMemo(
    () =>
      data.accounts.find((a) => a.id === data.player2AccountId && a.id !== p1Account?.id) ||
      data.accounts.find((a) => a.id !== p1Account?.id) ||
      null,
    [data.accounts, data.player2AccountId, p1Account?.id]
  );

  const raidBossCard = useMemo<ArkCard>(
    () => ({
      id: '__raid_colosso__',
      name: 'Colosso Abissal',
      subtitle: 'Chefão Raid · 500 HP',
      element: 'Vazio',
      archetype: 'Chefão Colossal',
      rarity: 'ENTIDADE',
      tcgRarity: 'ENTIDADE',
      colorPrimary: '#7c3aed',
      colorSecondary: '#be123c',
      corHp: '#a855f7',
      borderStyle: 'sombrio',
      foil: true,
      hp: 500,
      atk1: 45,
      atk2: 75,
      nomeAtk1: 'Onda de Choque AoE',
      nomeAtk2: 'Colapso Elemental',
      custo1: [{ tipo: 'fervor', qtd: 1 }],
      custo2: [{ tipo: 'fervor', qtd: 2 }],
      habNome: 'Égide Elemental',
      habTipo: 'ativa',
      habCargaMax: 2,
      habEfeito: 'escudo',
      habValor: 60,
      habDesc: 'Gera escudo elemental e dispara dano AoE em fases críticas.',
      soundUrl: 'sfx:explosao',
      traits: [{ id: 't-raid', label: 'Raid', value: '3 Fases' }],
      abilities: [],
      tags: ['raid', 'boss'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }),
    []
  );

  const cardsById = useMemo(
    () =>
      new Map<string, ArkCard>([
        ...data.cards.map((c): [string, ArkCard] => [c.id, c]),
        [raidBossCard.id, raidBossCard],
      ]),
    [data.cards, raidBossCard]
  );

  const [battle, setBattle] = useState<BattleState | null>(null);
  const [vsBot, setVsBot] = useState(false);
  const [raidMode, setRaidMode] = useState(false);
  const [raidPhase, setRaidPhase] = useState<1 | 2 | 3>(1);
  const { available: aiAvailable } = useAiAvailability();
  const [aiGemmaEnabled, setAiGemmaEnabled] = useState(false);
  const [aiBotThinking, setAiBotThinking] = useState(false);
  const [botSpeech, setBotSpeech] = useState<string | null>(null);
  const [turnLogOpen, setTurnLogOpen] = useState(true);
  const [turnLog, setTurnLog] = useState<
    Array<{
      id: number;
      rodada: number;
      player: string;
      text: string;
      kind: 'atk' | 'hab' | 'sup' | 'swap' | 'turn' | 'info';
    }>
  >([]);
  const [mobileSide, setMobileSide] = useState<BattlePlayerNum>(1);
  const [banner, setBanner] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [victoryModalOpen, setVictoryModalOpen] = useState(false);
  const [fx, setFx] = useState<{ 1: SideFx; 2: SideFx }>({
    1: { ...EMPTY_FX },
    2: { ...EMPTY_FX },
  });

  const itemSeqRef = useRef(1);
  const logSeqRef = useRef(1);
  const logListRef = useRef<HTMLDivElement | null>(null);
  const nextItemId = useCallback(() => itemSeqRef.current++, []);
  const timersRef = useRef<number[]>([]);
  const bannerTimerRef = useRef<number | null>(null);
  const audioCacheRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const botTurnStepRef = useRef<{ rodada: number; steps: number; drewItems: boolean }>({
    rodada: 0,
    steps: 0,
    drewItems: false,
  });

  const pushLog = useCallback(
    (
      rodada: number,
      player: string,
      text: string,
      kind: 'atk' | 'hab' | 'sup' | 'swap' | 'turn' | 'info'
    ) => {
      setTurnLog((prev) => [
        ...prev.slice(-79),
        { id: logSeqRef.current++, rodada, player, text, kind },
      ]);
    },
    []
  );

  useEffect(() => {
    if (logListRef.current && turnLogOpen) {
      logListRef.current.scrollTop = logListRef.current.scrollHeight;
    }
  }, [turnLog, turnLogOpen]);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      audioCacheRef.current.forEach((a) => {
        try {
          a.pause();
        } catch {
          // ignore
        }
      });
      audioCacheRef.current.clear();
    };
  }, []);

  // Esc toggles arena settings during battle (matching original batalha.js)
  useEffect(() => {
    if (!battle) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || victoryModalOpen) return;
      const target = ev.target as HTMLElement | null;
      if (target?.closest('input, textarea, select')) return;
      setConfigOpen((prev) => !prev);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [battle, victoryModalOpen]);

  // Keep live tray colors synced if updated inside the arena settings modal
  useEffect(() => {
    if (!battle) return;
    setBattle((prev) => {
      if (!prev) return prev;
      const a1 = data.accounts.find((a) => a.id === prev[1].perfil.accountId);
      const a2 = data.accounts.find((a) => a.id === prev[2].perfil.accountId);
      const c1 = safeHexColor(a1?.trayColor, ARK_TRAY_DEFAULT);
      const c2 = safeHexColor(a2?.trayColor, ARK_TRAY_DEFAULT);
      if (c1 === prev[1].perfil.corTema && c2 === prev[2].perfil.corTema) return prev;
      return {
        ...prev,
        1: { ...prev[1], perfil: { ...prev[1].perfil, corTema: c1 } },
        2: { ...prev[2], perfil: { ...prev[2].perfil, corTema: c2 } },
      };
    });
  }, [data.accounts, battle]);

  const playSound = useCallback(
    (url?: string) => {
      if (!audioEnabled || !url || audioVolume <= 0) return;
      if (isCustomArkSfx(url)) {
        playArkSynthSfx(url, audioVolume);
        return;
      }
      const safeUrl = sanitizeAssetUrl(url);
      if (!safeUrl) return;
      try {
        let el = audioCacheRef.current.get(safeUrl);
        if (!el) {
          el = new Audio(safeUrl);
          el.preload = 'none';
          audioCacheRef.current.set(safeUrl, el);
        }
        el.volume = Math.max(0, Math.min(1, audioVolume));
        el.currentTime = 0;
        void el.play().catch(() => {
          // autoplay blocked or unavailable in headless browser
        });
      } catch {
        // ignore audio errors
      }
    },
    [audioEnabled, audioVolume]
  );

  const showBanner = useCallback((text: string) => {
    setBanner(text);
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      setBanner(null);
      bannerTimerRef.current = null;
    }, 2600);
  }, []);

  const triggerAnim = useCallback(
    (num: BattlePlayerNum, anim: SideFx['anim'], ms = 420) => {
      setFx((prev) => ({ ...prev, [num]: { ...prev[num], anim } }));
      schedule(() => {
        setFx((prev) =>
          prev[num].anim === anim ? { ...prev, [num]: { ...prev[num], anim: '' } } : prev
        );
      }, ms);
    },
    [schedule]
  );

  const triggerFloat = useCallback(
    (num: BattlePlayerNum, floating: BattleFloatingText | null) => {
      if (!floating) return;
      setFx((prev) => ({ ...prev, [num]: { ...prev[num], floating } }));
      schedule(() => {
        setFx((prev) =>
          prev[num].floating === floating
            ? { ...prev, [num]: { ...prev[num], floating: null } }
            : prev
        );
      }, 950);
    },
    [schedule]
  );

  const burstSeqRef = useRef(1);

  const triggerElementalBurst = useCallback(
    (
      num: BattlePlayerNum,
      color: string,
      secondary: string,
      kind: ElementalBurst['kind'] = 'atk',
      count = 14
    ) => {
      const id = burstSeqRef.current++;
      const particles = Array.from({ length: count }, (_, i) => {
        const baseAngle = (Math.PI * 2 * i) / count;
        const jitter = (Math.random() - 0.5) * 0.35;
        return {
          angle: baseAngle + jitter,
          dist: (kind === 'ko' ? 76 : 54) + Math.random() * 44,
          size: (kind === 'ko' ? 7 : 5) + Math.random() * 6,
        };
      });
      const burst: ElementalBurst = { id, color, secondary, kind, particles };
      setFx((prev) => ({ ...prev, [num]: { ...prev[num], burst } }));
      schedule(() => {
        setFx((prev) =>
          prev[num].burst?.id === id ? { ...prev, [num]: { ...prev[num], burst: null } } : prev
        );
      }, kind === 'ko' ? 780 : 560);
    },
    [schedule]
  );

  const triggerSupportSplash = useCallback(
    (num: BattlePlayerNum, aura: SideFx['aura'], img: string) => {
      setFx((prev) => ({ ...prev, [num]: { ...prev[num], aura, supportImg: img } }));
      schedule(() => {
        setFx((prev) =>
          prev[num].supportImg === img
            ? { ...prev, [num]: { ...prev[num], aura: '', supportImg: null } }
            : prev
        );
      }, 1150);
    },
    [schedule]
  );

  const buildBotAccount = useCallback((): ArkAccount | null => {
    if (data.cards.length === 0) return null;
    const pool = [...data.cards];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const picked = pool.slice(0, ARK_MAX_DECK);
    return {
      id: 'ark_bot_tatico',
      name: 'Bot Tático',
      handle: '@bottatico',
      bio: 'Oponente automático de treino',
      avatarColor: '#8a0082',
      bannerColor: '#28031a',
      trayColor: '#251447',
      deckCardIds: picked.map((c) => c.id),
      deckEssences: suggestEssencesForCards(picked),
      ownedCardIds: {},
      createdAt: new Date().toISOString(),
    };
  }, [data.cards]);

  const startBattle = useCallback(
    (acc1: ArkAccount, acc2: ArkAccount | null, botMode = vsBot) => {
      const valid1 = (acc1.deckCardIds || []).filter((id) => cardsById.has(id));
      if (raidMode) {
        if (valid1.length === 0) {
          onNotify('Monte ao menos 1 especialista no seu deck antes de desafiar o Chefão Raid.');
          return;
        }
        const bossAccount: ArkAccount = {
          id: '__raid_boss_acc__',
          name: 'Colosso Abissal (Raid)',
          handle: '@colosso',
          avatarColor: '#7c3aed',
          bannerColor: '#4c1d95',
          trayColor: '#1e1b4b',
          deckCardIds: [raidBossCard.id],
          deckEssences: ['fervor', 'fervor', 'fervor', 'fervor'],
          ownedCardIds: { [raidBossCard.id]: 1 },
          createdAt: '2026-01-01T00:00:00.000Z',
        };
        const bossProfile = {
          ...accountToBattleProfile(bossAccount),
          nome: 'Colosso Abissal (Chefão)',
          cartasDeck: [raidBossCard.id],
        };
        const next = createBattleState(
          { ...accountToBattleProfile(acc1), cartasDeck: valid1 },
          bossProfile
        );
        const bossStats = resolveCardBattleStats(raidBossCard);
        next[2].ativa = {
          carta: raidBossCard,
          hp: 500,
          maxHp: 500,
          atk1: bossStats.atk1,
          atk2: bossStats.atk2,
          escudo: 120,
          cargaHab: 0,
        };
        setRaidPhase(1);
        botTurnStepRef.current = { rodada: 0, steps: 0, drewItems: false };
        setBattle(next);
        setTurnLog([
          {
            id: logSeqRef.current++,
            rodada: 1,
            player: 'RAID',
            text: `Chefão Colosso Abissal (500 HP · 120 Escudo Elemental) surgiu contra ${acc1.name}!`,
            kind: 'info',
          },
        ]);
        setVictoryModalOpen(false);
        setMobileSide(1);
        playSound('sfx:trovao');
        showBanner('MODO RAID: Colosso Abissal (500 HP) — Quebre o Escudo Elemental!');
        return;
      }

      const resolvedAcc2 = acc2 || (botMode ? buildBotAccount() : null);
      if (!resolvedAcc2) {
        onNotify('Selecione o segundo duelista ou ative o Modo Treino vs Bot.');
        return;
      }
      let valid2 = (resolvedAcc2.deckCardIds || []).filter((id) => cardsById.has(id));
      let effAcc2 = resolvedAcc2;
      if (valid2.length === 0 && botMode) {
        const autoBot = buildBotAccount();
        if (autoBot) {
          effAcc2 = {
            ...resolvedAcc2,
            deckCardIds: autoBot.deckCardIds,
            deckEssences: autoBot.deckEssences,
          };
          valid2 = autoBot.deckCardIds || [];
        }
      }
      if (valid1.length === 0 || valid2.length === 0) {
        onNotify('Monte ao menos 1 especialista no deck de cada jogador antes de duelar.');
        return;
      }
      const p2Profile = {
        ...accountToBattleProfile(effAcc2),
        nome: botMode && !effAcc2.name.includes('Bot') ? `${effAcc2.name} (Bot)` : effAcc2.name,
        cartasDeck: valid2,
      };
      const next = createBattleState(
        { ...accountToBattleProfile(acc1), cartasDeck: valid1 },
        p2Profile
      );
      botTurnStepRef.current = { rodada: 0, steps: 0, drewItems: false };
      setBattle(next);
      setTurnLog([
        {
          id: logSeqRef.current++,
          rodada: 1,
          player: 'Sistema',
          text: botMode
            ? `Treino vs Bot iniciado (${acc1.name} × ${p2Profile.nome}).`
            : `Duelo iniciado (${acc1.name} × ${p2Profile.nome}).`,
          kind: 'info',
        },
      ]);
      setFx({ 1: { ...EMPTY_FX }, 2: { ...EMPTY_FX } });
      setVictoryModalOpen(false);
      setConfigOpen(false);
      setMobileSide(1);
      playSound(ARK_SOUNDS.entrar);
      showBanner(`Duelo iniciado! ${acc1.name} começa — clique em +DECK.`);
    },
    [buildBotAccount, cardsById, onNotify, playSound, showBanner, vsBot]
  );

  const handleDrawDeck = useCallback(
    (num: BattlePlayerNum) => {
      if (!battle || battle[num].deckSorteado) return;
      const next = cloneBattleState(battle);
      const side = next[num];
      const pool = side.perfil.cartasDeck
        .map((id) => cardsById.get(id))
        .filter((c): c is ArkCard => Boolean(c));
      const drawn = drawDeck3(pool);
      side.banco = drawn.map((c) => (c ? instantiateBattleCard(c) : null));
      side.deckSorteado = true;
      setBattle(next);
      playSound(ARK_SOUNDS.deck);
      const count = side.banco.filter(Boolean).length;
      pushLog(next.rodada, side.perfil.nome, `sorteou ${count} especialista(s) do deck.`, 'info');
      showBanner(`${side.perfil.nome} sorteou ${count} especialista(s)!`);
    },
    [battle, cardsById, playSound, pushLog, showBanner]
  );

  const handleSwapBench = useCallback(
    (num: BattlePlayerNum, idx: number) => {
      if (!battle) return;
      const next = cloneBattleState(battle);
      const res = swapActiveCardInTurn(next, num, idx);
      if (!res.ok) {
        playSound(ARK_SOUNDS.erro);
        showBanner(res.erro);
        return;
      }
      setBattle(next);
      playSound(res.carta.soundUrl || ARK_SOUNDS.carta);
      const msg = res.trocou
        ? `trocou para ${res.carta.name}.`
        : `enviou ${res.carta.name} para campo.`;
      pushLog(next.rodada, next[num].perfil.nome, msg, 'swap');
      showBanner(`${next[num].perfil.nome} ${msg}`);
    },
    [battle, playSound, pushLog, showBanner]
  );

  const handleDrawItems = useCallback(
    (num: BattlePlayerNum, qty: number) => {
      if (!battle) return;
      const next = cloneBattleState(battle);
      const turnCheck = checkMandatoryTurn(next, num);
      if (!turnCheck.ok) {
        playSound(ARK_SOUNDS.erro);
        showBanner(turnCheck.erro);
        return;
      }
      next[num].itens.push(...drawBattleItems(next[num].perfil.essenciasDeck, qty, nextItemId));
      setBattle(next);
      playSound(ARK_SOUNDS.carta);
      pushLog(next.rodada, next[num].perfil.nome, `comprou +${qty} item(ns).`, 'info');
    },
    [battle, nextItemId, playSound, pushLog, showBanner]
  );

  const handleClearEssence = useCallback(
    (num: BattlePlayerNum, essId: ArkEssenceId) => {
      if (!battle) return;
      const next = cloneBattleState(battle);
      const turnCheck = checkMandatoryTurn(next, num);
      if (!turnCheck.ok) {
        playSound(ARK_SOUNDS.erro);
        showBanner(turnCheck.erro);
        return;
      }
      const before = next[num].itens.length;
      next[num].itens = next[num].itens.filter(
        (it) => !(it.categoria === 'essencia' && it.tipo === essId)
      );
      const removed = before - next[num].itens.length;
      setBattle(next);
      playSound(ARK_SOUNDS.carta);
      if (removed > 0) {
        const essNome = ARK_ESSENCE_MAP[essId]?.nome || essId;
        pushLog(next.rodada, next[num].perfil.nome, `removeu ${removed}× ${essNome}.`, 'info');
        showBanner(`${next[num].perfil.nome} removeu ${removed}× ${essNome}.`);
      }
    },
    [battle, playSound, pushLog, showBanner]
  );

  const handleToggleEssenceZone = useCallback(
    (num: BattlePlayerNum, idItem: number) => {
      if (!battle) return;
      const next = cloneBattleState(battle);
      const turnCheck = checkMandatoryTurn(next, num);
      if (!turnCheck.ok) {
        playSound(ARK_SOUNDS.erro);
        showBanner(turnCheck.erro);
        return;
      }
      const target = next[num].itens.find((i) => i.idItem === idItem && i.categoria === 'essencia');
      if (!target) return;
      target.zona = target.zona === 'mao' ? 'ativa' : 'mao';
      setBattle(next);
      playSound(ARK_SOUNDS.carta);
    },
    [battle, playSound, showBanner]
  );

  const handleDiscardItem = useCallback(
    (num: BattlePlayerNum, idItem: number) => {
      if (!battle) return;
      const next = cloneBattleState(battle);
      const turnCheck = checkMandatoryTurn(next, num);
      if (!turnCheck.ok) {
        playSound(ARK_SOUNDS.erro);
        showBanner(turnCheck.erro);
        return;
      }
      next[num].itens = next[num].itens.filter((i) => i.idItem !== idItem);
      setBattle(next);
      playSound(ARK_SOUNDS.carta);
    },
    [battle, playSound, showBanner]
  );

  const handleAttack = useCallback(
    (num: BattlePlayerNum, attackNum: 1 | 2) => {
      if (!battle) return;
      const attackerName = battle[num].perfil.nome;
      const attackerCard = battle[num].ativa?.carta;
      const attackerStats = attackerCard ? resolveCardBattleStats(attackerCard) : null;
      const attackCost = attackerStats
        ? attackNum === 2 && attackerStats.custo2.length > 0
          ? attackerStats.custo2
          : attackerStats.custo1
        : [];
      const primaryEssId = attackCost[0] ? migrateLegacyEssenceId(attackCost[0].tipo) : 'fervor';
      const primaryEss = ARK_ESSENCE_MAP[primaryEssId];
      const burstColor = primaryEss?.cor || '#fb7185';
      const burstSecondary = attackerStats?.corHp || primaryEss?.corFundo || '#fde047';

      const next = cloneBattleState(battle);
      const res = executeAttack(next, num, attackNum, nextItemId);
      if (!res.ok) {
        playSound(ARK_SOUNDS.erro);
        showBanner(res.erro);
        return;
      }
      // Raid Boss phase transitions & AoE shockwave
      if (raidMode && next[2].ativa && num === 1) {
        const bossHpRatio = next[2].ativa.hp / Math.max(1, next[2].ativa.maxHp);
        const nextPhase: 1 | 2 | 3 = bossHpRatio <= 0.3 ? 3 : bossHpRatio <= 0.65 ? 2 : 1;
        if (nextPhase > raidPhase) {
          setRaidPhase(nextPhase);
          next[2].ativa.escudo += nextPhase === 2 ? 80 : 100;
          next[2].ativa.atk1 += 15;
          next[2].ativa.atk2 += 20;
          if (next[1].ativa) {
            next[1].ativa.hp = Math.max(1, next[1].ativa.hp - 15);
          }
          playSound('sfx:explosao');
          pushLog(
            next.rodada,
            'RAID',
            `Fase ${nextPhase} ativada! Colosso Abissal regenerou Escudo Elemental e disparou Onda AoE (-15 HP).`,
            'hab'
          );
          showBanner(`FASE ${nextPhase} DO CHEFÃO! Escudo Elemental renovado + Onda AoE!`);
        }
      }

      setBattle(next);
      if (attackerCard?.soundUrl && isCustomArkSfx(attackerCard.soundUrl)) {
        playSound(attackerCard.soundUrl);
      } else {
        playSound(ARK_SOUNDS.dano);
      }
      triggerAnim(num, num === 1 ? 'ark-anim-avanco-dir' : 'ark-anim-avanco-esq', 360);
      triggerAnim(res.numAlvo, 'ark-anim-dano', 400);
      triggerElementalBurst(
        res.numAlvo,
        burstColor,
        burstSecondary,
        res.abate || res.vencedor ? 'ko' : 'atk',
        res.abate || res.vencedor ? 22 : attackNum === 2 ? 16 : 12
      );
      triggerFloat(res.numAlvo, {
        texto: res.absorvido > 0 ? `-${res.dano} (${res.absorvido} esc)` : `-${res.dano}`,
        cura: false,
      });

      const shieldSuffix = res.absorvido > 0 ? ` (${res.absorvido} esc.)` : '';
      const koSuffix = res.vencedor ? ' · VITÓRIA!' : res.abate ? ' · ABATE!' : '';
      pushLog(
        next.rodada,
        attackerName,
        `usou ${res.nomeGolpe} (-${res.dano} HP${shieldSuffix})${koSuffix}`,
        'atk'
      );

      if (res.vencedor) {
        playSound(ARK_SOUNDS.vitoria);
        showBanner(`${res.nomeGolpe} (-${res.dano}) — VITÓRIA!`);
        setVictoryModalOpen(true);
        onMatchVictory?.();
      } else if (res.abate) {
        playSound(ARK_SOUNDS.morte);
        showBanner(`${res.nomeGolpe} (-${res.dano}) — ESPECIALISTA ABATIDO!`);
      } else if (res.passivaProximo) {
        if (res.passivaProximo.flutuanteProprio) {
          triggerFloat(next.turno, res.passivaProximo.flutuanteProprio);
        }
        if (res.passivaProximo.flutuanteOponente) {
          triggerFloat(res.passivaProximo.numOponente, res.passivaProximo.flutuanteOponente);
        }
        pushLog(next.rodada, next[next.turno].perfil.nome, `Passiva: ${res.passivaProximo.mensagem}`, 'hab');
        showBanner(`${res.nomeGolpe}: -${res.dano} HP · ${res.passivaProximo.mensagem}`);
      } else if (res.absorvido > 0) {
        showBanner(`${res.nomeGolpe}: -${res.dano} HP (${res.absorvido} absorvido pelo escudo)!`);
      } else {
        showBanner(`${res.nomeGolpe}: -${res.dano} HP!`);
      }
    },
    [
      battle,
      nextItemId,
      playSound,
      pushLog,
      showBanner,
      triggerAnim,
      triggerElementalBurst,
      triggerFloat,
    ]
  );

  const handleUseAbility = useCallback(
    (num: BattlePlayerNum) => {
      if (!battle) return;
      const next = cloneBattleState(battle);
      const res = useAbility(next, num, nextItemId);
      if (!res.ok) {
        playSound(ARK_SOUNDS.erro);
        showBanner(res.erro);
        return;
      }
      setBattle(next);
      playSound(ARK_SOUNDS.entrar);
      if (res.flutuanteProprio) {
        triggerFloat(num, res.flutuanteProprio);
        triggerElementalBurst(
          num,
          res.flutuanteProprio.cura ? '#34d399' : '#38bdf8',
          '#fde047',
          res.flutuanteProprio.cura ? 'heal' : 'shield',
          12
        );
      }
      if (res.flutuanteOponente) {
        triggerAnim(res.numOponente, 'ark-anim-dano', 400);
        triggerFloat(res.numOponente, res.flutuanteOponente);
        triggerElementalBurst(
          res.numOponente,
          '#f43f5e',
          '#fbbf24',
          res.abate || res.vencedor ? 'ko' : 'atk',
          res.abate || res.vencedor ? 20 : 14
        );
      }
      pushLog(next.rodada, next[num].perfil.nome, `Habilidade: ${res.mensagem}`, 'hab');
      showBanner(res.mensagem);
      if (res.vencedor) {
        playSound(ARK_SOUNDS.vitoria);
        setVictoryModalOpen(true);
      } else if (res.abate) {
        playSound(ARK_SOUNDS.morte);
      }
    },
    [
      battle,
      nextItemId,
      playSound,
      pushLog,
      showBanner,
      triggerAnim,
      triggerElementalBurst,
      triggerFloat,
    ]
  );

  const handleUseSupport = useCallback(
    (num: BattlePlayerNum, idItem: number) => {
      if (!battle) return;
      const next = cloneBattleState(battle);
      const res = executeSupport(next, num, idItem, nextItemId);
      if (!res.ok) {
        playSound(ARK_SOUNDS.erro);
        showBanner(res.erro);
        return;
      }
      setBattle(next);
      playSound(res.suporte.som);
      triggerSupportSplash(num, res.suporte.aura, res.suporte.img);
      if (res.flutuanteProprio) {
        triggerFloat(num, res.flutuanteProprio);
        triggerElementalBurst(num, '#e879f9', '#38bdf8', 'shield', 12);
      }
      if (res.flutuanteOponente) {
        triggerAnim(res.numOponente, 'ark-anim-dano', 400);
        triggerFloat(res.numOponente, res.flutuanteOponente);
        triggerElementalBurst(
          res.numOponente,
          '#f43f5e',
          '#e879f9',
          res.abate || res.vencedor ? 'ko' : 'atk',
          14
        );
      }
      pushLog(next.rodada, next[num].perfil.nome, `Suporte ${res.suporte.nome}: ${res.mensagem}`, 'sup');
      showBanner(res.mensagem);
      if (res.vencedor) {
        playSound(ARK_SOUNDS.vitoria);
        setVictoryModalOpen(true);
      } else if (res.abate) {
        playSound(ARK_SOUNDS.morte);
      }
    },
    [
      battle,
      nextItemId,
      playSound,
      pushLog,
      showBanner,
      triggerAnim,
      triggerElementalBurst,
      triggerFloat,
      triggerSupportSplash,
    ]
  );

  const handlePassTurn = useCallback(() => {
    if (!battle) return;
    const prevName = battle[battle.turno].perfil.nome;
    const next = cloneBattleState(battle);
    const res = passTurn(next, nextItemId);
    if (!res.ok) return;
    setBattle(next);
    playSound(ARK_SOUNDS.carta);
    const nextName = next[res.turno].perfil.nome;
    pushLog(res.rodada, prevName, `passou a vez para ${nextName}.`, 'turn');
    if (res.passiva) {
      if (res.passiva.flutuanteProprio) triggerFloat(res.turno, res.passiva.flutuanteProprio);
      if (res.passiva.flutuanteOponente) {
        triggerAnim(res.passiva.numOponente, 'ark-anim-dano', 400);
        triggerFloat(res.passiva.numOponente, res.passiva.flutuanteOponente);
      }
      pushLog(res.rodada, nextName, `Passiva: ${res.passiva.mensagem}`, 'hab');
      showBanner(`Passiva ativada! ${res.passiva.mensagem}`);
      if (res.passiva.vencedor) {
        playSound(ARK_SOUNDS.vitoria);
        setVictoryModalOpen(true);
      } else if (res.passiva.abate) {
        playSound(ARK_SOUNDS.morte);
      }
    } else {
      showBanner(`Vez de ${nextName} (Rodada ${res.rodada})`);
    }
  }, [battle, nextItemId, playSound, pushLog, showBanner, triggerAnim, triggerFloat]);

  // --- SMART TACTICAL BOT FOR PLAYER 2 (Modo Treino vs Bot) ---
  useEffect(() => {
    if (!vsBot || !battle || battle.vencedor || configOpen) return;

    const bot = battle[2];
    const p1 = battle[1];
    const botNeedsReplacement = bot.deckSorteado && !bot.ativa && bot.banco.some(Boolean);

    const pickBestBenchIndex = (): number => {
      const heldCounts: Partial<Record<ArkEssenceId, number>> = {};
      for (const it of bot.itens) {
        if (it.categoria !== 'essencia') continue;
        const k = migrateLegacyEssenceId(it.tipo);
        heldCounts[k] = (heldCounts[k] || 0) + 1;
      }
      const oppEffectiveHp = p1.ativa ? p1.ativa.hp + p1.ativa.escudo : 0;

      let bestIdx = -1;
      let bestScore = -1;
      bot.banco.forEach((inst, idx) => {
        if (!inst) return;
        const st = resolveCardBattleStats(inst.carta);
        const canAfford1 = st.custo1.every(
          (c) => (heldCounts[migrateLegacyEssenceId(c.tipo)] || 0) >= c.qtd
        );
        const canAfford2 =
          inst.atk2 > 0 &&
          st.custo2.length > 0 &&
          st.custo2.every((c) => (heldCounts[migrateLegacyEssenceId(c.tipo)] || 0) >= c.qtd);
        const maxAtk = Math.max(inst.atk1, inst.atk2);
        const synergyBonus = (canAfford2 ? 65 : 0) + (canAfford1 ? 40 : 0);
        const lethalBonus =
          oppEffectiveHp > 0 &&
          ((canAfford1 && inst.atk1 >= oppEffectiveHp) ||
            (canAfford2 && inst.atk2 >= oppEffectiveHp))
            ? 120
            : 0;
        const score = inst.hp * 0.65 + maxAtk * 1.45 + synergyBonus + lethalBonus;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = idx;
        }
      });
      return bestIdx;
    };

    // Immediate bench replacement if Player 1 knocked out Bot's active specialist
    if (botNeedsReplacement && battle.turno === 1) {
      const id = window.setTimeout(() => {
        const bestIdx = pickBestBenchIndex();
        if (bestIdx >= 0) handleSwapBench(2, bestIdx);
      }, 550);
      return () => window.clearTimeout(id);
    }

    if (battle.turno !== 2) return;

    if (botTurnStepRef.current.rodada !== battle.rodada) {
      botTurnStepRef.current = { rodada: battle.rodada, steps: 0, drewItems: false };
    }

    let cancelled = false;
    const ctrl = new AbortController();

    const timerId = window.setTimeout(async () => {
      const tracker = botTurnStepRef.current;
      if (tracker.steps >= 14) {
        handlePassTurn();
        return;
      }
      tracker.steps += 1;

      // 1. Draw deck if not yet drawn
      if (!bot.deckSorteado) {
        handleDrawDeck(2);
        return;
      }

      // 2. Deploy best specialist if active slot is empty
      if (!bot.ativa) {
        const bestIdx = pickBestBenchIndex();
        if (bestIdx >= 0) {
          handleSwapBench(2, bestIdx);
        } else {
          handlePassTurn();
        }
        return;
      }

      // 3. Draw items once per turn if total items < 7
      if (!tracker.drewItems && bot.itens.length < 7) {
        tracker.drewItems = true;
        handleDrawItems(2, 8);
        return;
      }

      const activeStats = resolveCardBattleStats(bot.ativa.carta);

      const runDeterministicDecision = () => {
        if (!bot.ativa) {
          handlePassTurn();
          return;
        }
        // 4. Use charged active ability when ready
        if (activeStats.habTipo !== 'passiva' && isAbilityReady(bot.ativa)) {
          const needHeal =
            activeStats.habEfeito === 'cura' && bot.ativa.hp >= bot.ativa.maxHp * 0.85;
          if (!needHeal) {
            handleUseAbility(2);
            return;
          }
        }

        // 5. Play a beneficial support card from hand
        const supportCandidates = bot.itens.filter((it) => {
          if (it.categoria !== 'suporte') return false;
          const sid = it.tipo as ArkSupportId;
          if ((sid === 'MEDO' || sid === 'monah') && bot.ativa && bot.ativa.hp >= bot.ativa.maxHp * 0.8) {
            return false;
          }
          return true;
        });
        if (supportCandidates.length > 0 && p1.ativa) {
          const lowHp = bot.ativa.hp <= bot.ativa.maxHp * 0.5;
          const preferred =
            (lowHp
              ? supportCandidates.find((it) => it.tipo === 'MEDO' || it.tipo === 'monah' || it.tipo === 'leo')
              : supportCandidates.find((it) => it.tipo !== 'MEDO' && it.tipo !== 'monah')) ||
            supportCandidates[0];
          handleUseSupport(2, preferred.idItem);
          return;
        }

        // 6. Strategic attack & essence activation
        if (p1.ativa) {
          const oppEffectiveHp = p1.ativa.hp + p1.ativa.escudo;
          const hasAtk2 = bot.ativa.atk2 > 0 && activeStats.custo2.length > 0;
          const canAtk1Now = canPayCost(bot.itens, activeStats.custo1);
          const canAtk2Now = hasAtk2 && canPayCost(bot.itens, activeStats.custo2);

          const combinedCounts: Partial<Record<ArkEssenceId, number>> = {};
          const activeCounts: Partial<Record<ArkEssenceId, number>> = {};
          for (const it of bot.itens) {
            if (it.categoria !== 'essencia') continue;
            const k = migrateLegacyEssenceId(it.tipo);
            combinedCounts[k] = (combinedCounts[k] || 0) + 1;
            if (it.zona === 'ativa') activeCounts[k] = (activeCounts[k] || 0) + 1;
          }

          const isAffordableFromHand = (cost: typeof activeStats.custo1) =>
            cost.every((c) => (combinedCounts[migrateLegacyEssenceId(c.tipo)] || 0) >= c.qtd);

          const atk1Lethal = bot.ativa.atk1 >= oppEffectiveHp;
          const atk2Lethal = hasAtk2 && bot.ativa.atk2 >= oppEffectiveHp;
          const atk2AffordableThisTurn = hasAtk2 && isAffordableFromHand(activeStats.custo2);

          if (canAtk1Now && atk1Lethal) {
            handleAttack(2, 1);
            return;
          }
          if (canAtk2Now && (atk2Lethal || bot.ativa.atk2 >= bot.ativa.atk1)) {
            handleAttack(2, 2);
            return;
          }
          const shouldChargeAtk2First =
            !canAtk2Now && atk2AffordableThisTurn && bot.ativa.atk2 > bot.ativa.atk1;

          if (canAtk1Now && !shouldChargeAtk2First) {
            handleAttack(2, 1);
            return;
          }

          // 7. Activate needed essences from hand
          const rankedCosts = hasAtk2
            ? bot.ativa.atk2 >= bot.ativa.atk1
              ? [activeStats.custo2, activeStats.custo1]
              : [activeStats.custo1, activeStats.custo2]
            : [activeStats.custo1];

          for (const cost of rankedCosts) {
            if (isAffordableFromHand(cost)) {
              for (const c of cost) {
                const k = migrateLegacyEssenceId(c.tipo);
                if ((activeCounts[k] || 0) < c.qtd) {
                  const handEss = bot.itens.find(
                    (it) =>
                      it.categoria === 'essencia' &&
                      it.zona === 'mao' &&
                      migrateLegacyEssenceId(it.tipo) === k
                  );
                  if (handEss) {
                    handleToggleEssenceZone(2, handEss.idItem);
                    return;
                  }
                }
              }
            }
          }

          const neededSet = new Set(
            [...activeStats.custo1, ...activeStats.custo2].map((c) =>
              migrateLegacyEssenceId(c.tipo)
            )
          );
          const activeTotal = bot.itens.filter(
            (i) => i.categoria === 'essencia' && i.zona === 'ativa'
          ).length;
          if (activeTotal < 5) {
            const usefulHand = bot.itens.find(
              (i) =>
                i.categoria === 'essencia' &&
                i.zona === 'mao' &&
                neededSet.has(migrateLegacyEssenceId(i.tipo))
            );
            if (usefulHand) {
              handleToggleEssenceZone(2, usefulHand.idItem);
              return;
            }
          }
        }

        // 8. Pass turn cleanly
        handlePassTurn();
      };

      if (aiGemmaEnabled && aiAvailable && bot.ativa && p1.ativa) {
        const validIds: string[] = [];
        const descLines: string[] = [];

        if (activeStats.habTipo !== 'passiva' && isAbilityReady(bot.ativa)) {
          validIds.push('ability');
          descLines.push(`ability: usar habilidade ativa (${activeStats.habEfeito})`);
        }
        for (const sup of bot.itens.filter((i) => i.categoria === 'suporte').slice(0, 3)) {
          const aid = `sup:${sup.idItem}`;
          validIds.push(aid);
          descLines.push(`${aid}: suporte ${sup.tipo}`);
        }
        if (canPayCost(bot.itens, activeStats.custo1)) {
          validIds.push('atk1');
          descLines.push(`atk1: ataque 1 (${bot.ativa.atk1} de dano)`);
        }
        if (
          bot.ativa.atk2 > 0 &&
          activeStats.custo2.length > 0 &&
          canPayCost(bot.itens, activeStats.custo2)
        ) {
          validIds.push('atk2');
          descLines.push(`atk2: ataque 2 (${bot.ativa.atk2} de dano)`);
        }
        const activeEssCount = bot.itens.filter(
          (i) => i.categoria === 'essencia' && i.zona === 'ativa'
        ).length;
        if (activeEssCount < 5) {
          for (const ess of bot.itens
            .filter((i) => i.categoria === 'essencia' && i.zona === 'mao')
            .slice(0, 3)) {
            const aid = `ess:${ess.idItem}`;
            validIds.push(aid);
            descLines.push(`${aid}: ativar essência ${migrateLegacyEssenceId(ess.tipo)}`);
          }
        }
        validIds.push('pass');
        descLines.push(`pass: encerrar turno`);

        if (validIds.length > 1) {
          setAiBotThinking(true);
          try {
            const prompt = [
              `Você controla o Bot (${bot.perfil.nome}) no jogo de cartas Arkanyamon.`,
              `Sua carta ativa: ${bot.ativa.carta.name} (${bot.ativa.hp}/${bot.ativa.maxHp} HP, escudo ${bot.ativa.escudo}).`,
              `Carta ativa do oponente: ${p1.ativa.carta.name} (${p1.ativa.hp}/${p1.ativa.maxHp} HP, escudo ${p1.ativa.escudo}).`,
              `Ações legais agora:\n${descLines.join('\n')}`,
              `Escolha a melhor ação tática e responda APENAS JSON válido: {"actionId":"...","reaction":"fala curta de duelo (máx 8 palavras)"}`,
            ].join('\n');

            const res = await generateAiJson(
              {
                prompt,
                systemPrompt: 'Você é um duelista tático de TCG respondendo apenas JSON válido.',
                temperature: 0.35,
                maxOutputTokens: 130,
                signal: ctrl.signal,
              },
              (raw) => parseArkBotDecisionJson(raw, validIds)
            );

            if (cancelled) return;
            const chosen = res.data.actionId;
            if (chosen) {
              if (res.data.reaction) setBotSpeech(res.data.reaction);
              if (chosen === 'ability') {
                handleUseAbility(2);
                return;
              }
              if (chosen === 'atk1') {
                handleAttack(2, 1);
                return;
              }
              if (chosen === 'atk2') {
                handleAttack(2, 2);
                return;
              }
              if (chosen === 'pass') {
                handlePassTurn();
                return;
              }
              if (chosen.startsWith('sup:')) {
                handleUseSupport(2, Number(chosen.slice(4)));
                return;
              }
              if (chosen.startsWith('ess:')) {
                handleToggleEssenceZone(2, Number(chosen.slice(4)));
                return;
              }
            }
          } catch {
            // silent deterministic fallback
          } finally {
            if (!cancelled) setAiBotThinking(false);
          }
        }
      }

      if (!cancelled) {
        runDeterministicDecision();
      }
    }, 560);

    return () => {
      cancelled = true;
      ctrl.abort();
      setAiBotThinking(false);
      window.clearTimeout(timerId);
    };
  }, [
    vsBot,
    aiGemmaEnabled,
    aiAvailable,
    battle,
    configOpen,
    handleAttack,
    handleDrawDeck,
    handleDrawItems,
    handlePassTurn,
    handleSwapBench,
    handleToggleEssenceZone,
    handleUseAbility,
    handleUseSupport,
  ]);

  const setAccountTrayColor = (accountId: string, hex: string) => {
    onUpdateData((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === accountId ? { ...a, trayColor: hex } : a)),
    }));
  };

  // --- PRE-BATTLE LOBBY ---
  if (!battle) {
    const p1DeckCount = (p1Account?.deckCardIds || []).filter((id) => cardsById.has(id)).length;
    const p2DeckCount = (p2Account?.deckCardIds || []).filter((id) => cardsById.has(id)).length;
    const canStart = vsBot
      ? Boolean(p1Account && p1DeckCount > 0 && data.cards.length > 0)
      : Boolean(
          p1Account && p2Account && p1Account.id !== p2Account.id && p1DeckCount > 0 && p2DeckCount > 0
        );

    return (
      <div
        className="h-full overflow-y-auto flex items-center justify-center p-4 sm:p-6"
        style={{
          background: `linear-gradient(135deg, ${arenaAccent}bb 0%, #14020df0 55%, #0d0614f5 100%), url(${ARK_GALAXY_BG_IMG}) center / cover no-repeat`,
        }}
      >
        <div className="w-full max-w-2xl rounded-2xl bg-[#13030f]/92 border border-white/15 backdrop-blur-xl p-6 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.65)] space-y-6">
          <div className="flex flex-col items-center text-center gap-2">
            <img
              src={ARK_TITLE_LOGO_IMG}
              alt="Arkanyamon"
              className="h-12 sm:h-14 object-contain drop-shadow-[0_4px_18px_rgba(216,0,76,0.45)]"
            />
            <p className="text-xs text-purple-200/75">
              Duelo 2P local ou Treino vs Bot · 6 especialistas (3 em campo) · 6 essências & 8 suportes
            </p>
          </div>

          {/* Mode Toggle: 2P Local vs Modo Treino vs Bot vs Modo Raid / Chefão */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRaidMode(false);
                setVsBot(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                !vsBot && !raidMode
                  ? 'bg-gradient-to-r from-[#d8004c] to-[#8a0082] border-rose-400/70 text-white shadow-md'
                  : 'bg-black/35 border-white/15 text-purple-200/75 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              2P Local
            </button>
            <button
              type="button"
              onClick={() => {
                setRaidMode(false);
                setVsBot(true);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                vsBot && !raidMode
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 border-fuchsia-400/70 text-white shadow-md'
                  : 'bg-black/35 border-white/15 text-purple-200/75 hover:text-white'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              Modo Treino vs Bot
            </button>
            <AccessibleTooltip
              title="Modo Raid / Chefão"
              content="Enfrente o Colosso Abissal (500 HP) com Escudo Elemental, ataques AoE e 3 fases usando seu deck."
              side="top"
            >
              <button
                type="button"
                onClick={() => {
                  setRaidMode(true);
                  setVsBot(true);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                  raidMode
                    ? 'bg-gradient-to-r from-amber-600 to-rose-700 border-amber-400/70 text-white shadow-md'
                    : 'bg-black/35 border-white/15 text-purple-200/75 hover:text-white'
                }`}
              >
                <Skull className="w-3.5 h-3.5" />
                Modo Raid / Chefão
              </button>
            </AccessibleTooltip>
            {vsBot && (
              <GameAiToggle
                enabled={aiGemmaEnabled}
                onChange={setAiGemmaEnabled}
                compact
              />
            )}
            {false && vsBot && (
              <AccessibleTooltip
                title="Bot Tático com Gemma (IA)"
                content={
                  aiAvailable
                    ? 'Alterna entre bot local determinístico e decisões táticas por Gemma 3.'
                    : 'Requer GEMINI_API_KEY configurada nos Segredos do servidor.'
                }
                side="top"
              >
                <button
                  type="button"
                  disabled={!aiAvailable}
                  onClick={() => setAiGemmaEnabled((v) => !v)}
                  aria-pressed={aiGemmaEnabled && aiAvailable}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 transition-all ${
                    !aiAvailable
                      ? 'bg-black/30 border-white/10 text-purple-200/45 opacity-55 cursor-not-allowed'
                      : aiGemmaEnabled
                        ? 'bg-violet-500/25 border-violet-300/75 text-violet-100 cursor-pointer'
                        : 'bg-black/35 border-white/15 text-purple-200/80 hover:text-white cursor-pointer'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>IA (Gemma): {aiGemmaEnabled && aiAvailable ? 'On' : 'Off'}</span>
                </button>
              </AccessibleTooltip>
            )}
          </div>

          {data.cards.length === 0 ? (
            <div className="rounded-xl bg-black/35 border border-white/15 p-5 text-center space-y-3">
              <p className="text-sm text-purple-100 font-medium">
                Adicione especialistas antes de iniciar o duelo.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onImportOfficials}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Importar especialistas oficiais
                </button>
              </div>
            </div>
          ) : data.accounts.length < (vsBot ? 1 : 2) ? (
            <div className="rounded-xl bg-black/35 border border-white/15 p-5 text-center space-y-3">
              <p className="text-sm text-purple-100 font-medium">
                {vsBot
                  ? 'Crie ao menos 1 conta para treinar contra o Bot.'
                  : `Crie ao menos 2 contas para duelar (${data.accounts.length}/2 criadas), ou ative o Modo Treino vs Bot.`}
              </p>
              <button
                type="button"
                onClick={onOpenAccounts}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Criar contas
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    {
                      slot: 1 as const,
                      label: 'Primeiro a jogar (Você)',
                      acc: p1Account,
                      deckCount: p1DeckCount,
                      otherId: p2Account?.id,
                      onChange: (id: string) =>
                        onUpdateData((prev) => ({ ...prev, player1AccountId: id })),
                    },
                    {
                      slot: 2 as const,
                      label: vsBot ? 'Oponente (Controlado pelo Bot)' : 'Desafiante',
                      acc: p2Account,
                      deckCount: p2DeckCount,
                      otherId: p1Account?.id,
                      onChange: (id: string) =>
                        onUpdateData((prev) => ({ ...prev, player2AccountId: id })),
                    },
                  ]
                ).map(({ slot, label, acc, deckCount, otherId, onChange }) => (
                  <div
                    key={slot}
                    className={`rounded-xl bg-black/40 border p-4 space-y-2.5 ${
                      slot === 2 && vsBot ? 'border-fuchsia-500/45' : 'border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-200/70 inline-flex items-center gap-1">
                        {slot === 2 && vsBot && <Bot className="w-3.5 h-3.5 text-fuchsia-400" />}
                        {label}
                      </span>
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/35 shrink-0"
                        title="Cor da bandeja"
                        style={{ backgroundColor: safeHexColor(acc?.trayColor, ARK_TRAY_DEFAULT) }}
                      />
                    </div>
                    {slot === 2 && vsBot && !acc ? (
                      <div className="h-9 px-3 rounded-lg bg-[#1d0718] border border-fuchsia-500/35 text-sm text-fuchsia-200 flex items-center justify-between">
                        <span className="font-semibold">Bot Tático (Deck Automático)</span>
                        <span className="text-[10px] font-mono text-fuchsia-300/80">6 cartas</span>
                      </div>
                    ) : (
                      <select
                        value={acc?.id || ''}
                        onChange={(e) => onChange(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg bg-[#1d0718] border border-white/20 text-sm text-white"
                      >
                        {data.accounts.map((a) => (
                          <option key={a.id} value={a.id} disabled={a.id === otherId}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="flex items-center justify-between text-xs text-purple-200/75">
                      <span className="font-mono tabular-nums">
                        {slot === 2 && vsBot && deckCount === 0
                          ? 'Deck automático do Bot será sorteado'
                          : `Deck: ${deckCount}/${ARK_MAX_DECK} · Ess: ${(acc?.deckEssences || []).length || 6}/6`}
                      </span>
                      {acc && deckCount === 0 && !(slot === 2 && vsBot) && (
                        <button
                          type="button"
                          onClick={() => onQuickAutoDeck(acc.id)}
                          className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
                        >
                          Sortear deck
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!canStart}
                  onClick={() => p1Account && startBattle(p1Account, p2Account, vsBot)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-[#d8004c] to-[#8a0082] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed shadow-lg transition-all"
                >
                  {vsBot ? <Bot className="w-4 h-4" /> : <Swords className="w-4 h-4" />}
                  {vsBot ? 'Iniciar treino vs Bot' : 'Iniciar duelo'}
                </button>
                <button
                  type="button"
                  onClick={onOpenDecks}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-purple-100 bg-white/5 hover:bg-white/10 border border-white/15 transition-colors"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Editar decks
                </button>
                <button
                  type="button"
                  onClick={onOpenAccounts}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-purple-100 bg-white/5 hover:bg-white/10 border border-white/15 transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Contas
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // --- LIVE 2P BATTLE ARENA ---
  const activePlayerName = battle[battle.turno].perfil.nome;

  const renderPlayerZone = (num: BattlePlayerNum) => {
    const side = battle[num];
    const opp = battle[num === 1 ? 2 : 1];
    const sideFx = fx[num];
    const isTurn = battle.turno === num;
    const isBotSide = vsBot && num === 2;
    const canHumanAct = isTurn && !isBotSide;
    const needsReplacement = side.deckSorteado && !side.ativa && side.banco.some(Boolean);
    const mirror = num === 2;
    const remaining = countRemainingCards(side);

    const activeStats = side.ativa ? resolveCardBattleStats(side.ativa.carta) : null;
    const ready1 = Boolean(
      canHumanAct && side.ativa && opp.ativa && activeStats && canPayCost(side.itens, activeStats.custo1)
    );
    const ready2 = Boolean(
      canHumanAct &&
        side.ativa &&
        opp.ativa &&
        activeStats &&
        side.ativa.atk2 > 0 &&
        activeStats.custo2.length > 0 &&
        canPayCost(side.itens, activeStats.custo2)
    );

    const renderStrip = (
      zona: 'ativa' | 'mao',
      title: string,
      hint: string,
      emptyText: string
    ) => {
      const items = side.itens.filter((i) => i.zona === zona);
      return (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold text-purple-100/75 px-0.5">
            <span>
              {title} <span className="font-mono tabular-nums">({items.length})</span>
            </span>
            <span className="opacity-75">{hint}</span>
          </div>
          <div className="min-h-[68px] p-1.5 rounded-lg bg-black/35 border border-white/10 flex items-center gap-1.5 overflow-x-auto">
            {items.length === 0 ? (
              <span className="text-[11px] text-purple-100/45 px-2 select-none">{emptyText}</span>
            ) : (
              items.map((item) => {
                const isEss = item.categoria === 'essencia';
                const essId = isEss ? migrateLegacyEssenceId(item.tipo) : null;
                const ess = essId ? ARK_ESSENCE_MAP[essId] : null;
                const sup = !isEss ? ARK_SUPPORTS[item.tipo as ArkSupportId] : null;
                const imgSrc = sup?.img || ARK_CARD_BACK_IMG;
                const alt = isEss ? ess?.nome || item.tipo : sup?.nome || item.tipo;
                const tooltip = isEss
                  ? `${alt} (${ess?.elemento || ''}) — clique para ${zona === 'mao' ? 'ativar' : 'devolver à mão'}`
                  : `${sup?.nome}: ${sup?.desc}`;

                return (
                  <div key={item.idItem} className="relative shrink-0 group">
                    <button
                      type="button"
                      disabled={!canHumanAct}
                      title={tooltip}
                      onClick={() =>
                        isEss
                          ? handleToggleEssenceZone(num, item.idItem)
                          : handleUseSupport(num, item.idItem)
                      }
                      onContextMenu={(ev) => {
                        ev.preventDefault();
                        if (canHumanAct) handleDiscardItem(num, item.idItem);
                      }}
                      className={`relative w-[46px] h-[62px] rounded-md overflow-hidden border transition-all select-none ${
                        isEss
                          ? 'border-white/25 hover:border-white'
                          : 'border-amber-300/80 shadow-[0_0_8px_rgba(252,211,77,0.3)] hover:scale-105'
                      } ${!canHumanAct ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:-translate-y-0.5'}`}
                      style={
                        isEss && ess
                          ? {
                              background: `linear-gradient(155deg, ${ess.corFundo}, #0f0715 80%)`,
                            }
                          : undefined
                      }
                    >
                      {isEss && essId ? (
                        <div className="w-full h-full flex flex-col items-center justify-center pb-2.5">
                          <EssenceGlyphOrb essenceId={essId} size="md" />
                        </div>
                      ) : (
                        <img
                          src={imgSrc}
                          alt={alt}
                          decoding="async"
                          draggable={false}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <span
                        className={`absolute bottom-0 inset-x-0 text-[8px] font-extrabold text-center py-[1px] leading-none tracking-tight ${
                          isEss
                            ? 'bg-black/75 text-white'
                            : 'bg-amber-400/90 text-black'
                        }`}
                      >
                        {isEss ? ess?.sigla || item.tipo : 'SUP'}
                      </span>
                    </button>
                    {canHumanAct && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleDiscardItem(num, item.idItem);
                        }}
                        title="Descartar"
                        aria-label={`Descartar ${alt}`}
                        className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-black/90 border border-white/40 text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-rose-600 transition-opacity"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      );
    };

    return (
      <section
        key={num}
        className={`min-w-0 rounded-2xl border p-3.5 flex flex-col gap-3 bg-[#150310]/90 backdrop-blur-md transition-all duration-200 ${
          isTurn
            ? 'border-rose-400/80 shadow-[0_0_28px_rgba(244,63,94,0.22)]'
            : 'border-white/12'
        } ${!isTurn && !needsReplacement && side.deckSorteado ? 'opacity-80' : ''} ${
          mobileSide === num ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {/* Header (no J1/J2 labels, ZERO levels, ZERO W/L score) */}
        <div className={`flex items-center justify-between gap-2 ${mirror ? 'flex-row-reverse text-right' : ''}`}>
          <div className={`flex items-center gap-2 flex-wrap ${mirror ? 'flex-row-reverse' : ''}`}>
            <span className="text-base font-bold text-white tracking-tight inline-flex items-center gap-1.5">
              {isBotSide && <Bot className="w-4 h-4 text-fuchsia-400 shrink-0" />}
              {side.perfil.nome}
            </span>
            {isTurn ? (
              <span className="text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-100">
                {isBotSide ? 'Bot jogando...' : 'Sua vez'}
              </span>
            ) : (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white/10 border border-white/20 text-purple-100/75">
                {needsReplacement ? (isBotSide ? 'Bot escolhendo...' : 'Escolha carta') : 'Aguardando'}
              </span>
            )}
          </div>
          <span className="text-[11px] font-mono tabular-nums text-purple-200/70">
            {side.deckSorteado ? `Restam ${remaining}` : `${side.perfil.cartasDeck.length} no deck`}
          </span>
        </div>

        {isBotSide && aiGemmaEnabled && (aiBotThinking || botSpeech) && (
          <div className="px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-400/35 text-[11px] text-violet-100 flex items-center justify-end gap-1.5">
            {aiBotThinking ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                <span>Gemma calculando jogada...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3 h-3 text-violet-300 shrink-0" />
                <span className="truncate">&ldquo;{botSpeech}&rdquo;</span>
              </>
            )}
          </div>
        )}

        {/* Combat row: lateral bench (3 mini slots + +DECK) + active specialist card + ability charge bar */}
        <div className={`flex items-center justify-center gap-3 sm:gap-4 py-0.5 ${mirror ? 'flex-row-reverse' : ''}`}>
          <div className="w-[74px] sm:w-[82px] shrink-0 flex flex-col gap-1.5">
            {side.banco.map((inst, idx) =>
              inst ? (
                <SpecialistCard
                  key={`${inst.carta.id}-${idx}`}
                  card={inst.carta}
                  size="mini"
                  hpOverride={inst.hp}
                  atk1Override={inst.atk1}
                  atk2Override={inst.atk2}
                  showAttacks={false}
                  disabled={isBotSide || (!isTurn && Boolean(side.ativa))}
                  onClick={() => handleSwapBench(num, idx)}
                  ariaLabel={`Colocar ${inst.carta.name} em campo (${side.perfil.nome})`}
                  className="hover:scale-[1.04]"
                />
              ) : (
                <CardBackSlot key={`empty-${idx}`} />
              )
            )}
            <button
              type="button"
              disabled={isBotSide || side.deckSorteado}
              onClick={() => handleDrawDeck(num)}
              aria-label={`+DECK ${side.perfil.nome}`}
              className="w-full h-8 rounded-lg text-[11px] font-extrabold tracking-wide text-white bg-gradient-to-r from-[#d8004c] to-[#8a0082] hover:brightness-110 disabled:opacity-45 disabled:cursor-default transition-all"
            >
              {side.deckSorteado ? 'DECK OK' : '+DECK'}
            </button>
          </div>

          <div className="w-[228px] sm:w-[254px] max-w-full flex flex-col items-center gap-1.5 relative">
            <div className={`relative w-full ${sideFx.anim}`}>
              {sideFx.supportImg ? (
                <div
                  className={`relative aspect-[5/7] w-full rounded-xl overflow-hidden border border-amber-300/80 shadow-2xl ${
                    sideFx.aura ? 'ring-2 ring-fuchsia-400' : ''
                  }`}
                >
                  <img
                    src={sideFx.supportImg}
                    alt="Suporte ativado"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : side.ativa ? (
                <>
                  <SpecialistCard
                    card={side.ativa.carta}
                    size="grande"
                    hpOverride={side.ativa.hp}
                    atk1Override={side.ativa.atk1}
                    atk2Override={side.ativa.atk2}
                    onAttack={(atkNum) => handleAttack(num, atkNum)}
                    attacksDisabled={!canHumanAct}
                    attacksReady={{ 1: ready1, 2: ready2 }}
                    aura={sideFx.aura}
                  />
                  {side.ativa.escudo > 0 && (
                    <span
                      title={`Escudo absorve os próximos ${side.ativa.escudo} de dano`}
                      className="absolute top-9 right-2 z-[6] inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-900/90 border border-cyan-300 text-cyan-50 text-[11px] font-extrabold font-mono tabular-nums shadow-lg"
                    >
                      <Shield className="w-3 h-3" />
                      {side.ativa.escudo}
                    </span>
                  )}
                </>
              ) : (
                <CardBackSlot
                  label={side.deckSorteado ? 'Escolha um especialista' : 'Clique em +DECK'}
                />
              )}

              {sideFx.floating && (
                <span
                  className={`ark-flutuante absolute top-1/2 left-1/2 z-20 pointer-events-none whitespace-nowrap px-2.5 py-0.5 rounded-lg text-lg font-black font-mono tabular-nums shadow-xl border ${
                    sideFx.floating.cura
                      ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                      : 'bg-rose-950/90 border-rose-400 text-rose-100'
                  }`}
                >
                  {sideFx.floating.texto}
                </span>
              )}

              {sideFx.burst && (
                <div
                  key={sideFx.burst.id}
                  aria-hidden="true"
                  className="absolute inset-0 z-30 pointer-events-none overflow-visible flex items-center justify-center"
                >
                  <span
                    className="absolute w-16 h-16 rounded-full"
                    style={{
                      border: `3px solid ${sideFx.burst.color}`,
                      boxShadow: `0 0 22px ${sideFx.burst.color}, inset 0 0 14px ${sideFx.burst.secondary}`,
                      animation: 'arkBurstRing 520ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                    }}
                  />
                  {sideFx.burst.particles.map((pt, idx) => {
                    const tx = Math.cos(pt.angle) * pt.dist;
                    const ty = Math.sin(pt.angle) * pt.dist;
                    return (
                      <span
                        key={idx}
                        className="absolute rounded-full"
                        style={
                          {
                            width: `${pt.size}px`,
                            height: `${pt.size}px`,
                            background: idx % 2 === 0 ? sideFx.burst!.color : sideFx.burst!.secondary,
                            boxShadow: `0 0 10px ${sideFx.burst!.color}`,
                            '--ark-tx': `${tx.toFixed(1)}px`,
                            '--ark-ty': `${ty.toFixed(1)}px`,
                            animation: 'arkBurstSpark 540ms cubic-bezier(0.12, 0.8, 0.32, 1) forwards',
                          } as CSSProperties
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Chargeable Ability Box */}
            {side.ativa && !sideFx.supportImg && activeStats && (() => {
              const tipo = activeStats.habTipo;
              const carga = side.ativa.cargaHab || 0;
              const maxCarga = getMaxCharge(side.ativa.carta);
              const full = isAbilityReady(side.ativa);
              const pct = Math.min(100, Math.round((carga / maxCarga) * 100));
              const fillColor =
                tipo === 'ofensiva'
                  ? 'bg-rose-500'
                  : tipo === 'defensiva'
                    ? 'bg-cyan-400'
                    : tipo === 'passiva'
                      ? 'bg-emerald-400'
                      : 'bg-amber-400';

              return (
                <>
                  <div
                    className={`w-full rounded-lg px-2.5 py-1.5 bg-[#10020b]/80 border flex flex-col gap-1 ${
                      full && tipo !== 'passiva'
                        ? 'border-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.25)]'
                        : 'border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="font-bold text-white truncate">{activeStats.habNome}</span>
                      <span className="text-[9.5px] font-mono tabular-nums text-purple-200/75 shrink-0">
                        {ARK_ABILITY_TYPE_SHORT[tipo]} · {carga}/{maxCarga}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${fillColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9.5px] text-purple-100/70 truncate" title={activeStats.habDesc}>
                        {activeStats.habDesc}
                      </span>
                      {tipo === 'passiva' ? (
                        <span className="text-[9px] font-extrabold text-emerald-300 shrink-0">
                          AUTO
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!full || !canHumanAct}
                          onClick={() => handleUseAbility(num)}
                          aria-label={`Usar habilidade ${activeStats.habNome} (${side.perfil.nome})`}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 transition-all ${
                            full && canHumanAct
                              ? 'bg-amber-400 text-black hover:bg-amber-300'
                              : 'bg-white/10 text-purple-100/50 cursor-not-allowed'
                          }`}
                        >
                          {full ? 'Usar' : `${carga}/${maxCarga}`}
                        </button>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] text-purple-100/55 text-center">
                    {isBotSide
                      ? isTurn
                        ? 'Bot executando jogada tática...'
                        : 'Controlado pelo Bot Tático'
                      : isTurn
                        ? 'Clique em um golpe na carta para atacar'
                        : `Aguardando turno de ${opp.perfil.nome}`}
                  </span>
                </>
              );
            })()}
          </div>
        </div>

        {/* Individual colored item tray */}
        <div
          className="rounded-xl p-2.5 border border-white/20 space-y-2 mt-auto"
          style={{
            background: `linear-gradient(180deg, ${side.perfil.corTema}dd 0%, ${side.perfil.corTema}88 100%)`,
          }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!canHumanAct}
              onClick={() => handleDrawItems(num, 8)}
              aria-label={`+8 ITENS ${side.perfil.nome}`}
              className="h-7 px-2.5 rounded-md text-[11px] font-extrabold text-white bg-gradient-to-r from-[#d8004c] to-[#8a0082] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              +8 ITENS
            </button>
            <button
              type="button"
              disabled={!canHumanAct}
              onClick={() => handleDrawItems(num, 1)}
              aria-label={`Comprar 1 item ${side.perfil.nome}`}
              className="h-7 px-2 rounded-md text-[11px] font-bold text-white bg-black/35 hover:bg-black/55 border border-white/25 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              +1
            </button>
            <select
              disabled={!canHumanAct}
              value=""
              onChange={(e) => {
                if (e.target.value) handleClearEssence(num, e.target.value as ArkEssenceId);
              }}
              aria-label={`Limpar essência de ${side.perfil.nome}`}
              className="ml-auto h-7 px-2 rounded-md text-[11px] bg-black/45 border border-white/20 text-purple-100 disabled:opacity-40"
            >
              <option value="">Limpar essência...</option>
              {ARK_ESSENCES.map((ess) => (
                <option key={ess.id} value={ess.id}>
                  {ess.nome}
                </option>
              ))}
            </select>
          </div>

          {renderStrip(
            'ativa',
            'Essências ativas',
            'Clique devolve',
            'Clique nas essências da mão para carregar ataques'
          )}
          {renderStrip(
            'mao',
            'Mão',
            'Clique usa · × descarta',
            'Clique em +8 ITENS para comprar essências e suportes'
          )}
        </div>
      </section>
    );
  };

  return (
    <div
      className="h-full flex flex-col overflow-hidden relative"
      style={{
        background: `linear-gradient(90deg, ${arenaAccent}cc 0%, #1a0313cc 50%, #3a0440cc 100%), url(${ARK_GALAXY_BG_IMG}) center / cover no-repeat`,
      }}
    >
      {/* Arena top bar */}
      <div className="h-12 px-3.5 border-b border-white/15 bg-[#0f020b]/95 backdrop-blur-md flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setConfigOpen(true)}
            title="Opções do duelo (Esc)"
            aria-label="Opções do duelo"
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/12 border border-white/15 text-purple-100 flex items-center justify-center shrink-0 transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateData((prev) => ({ ...prev, audioEnabled: prev.audioEnabled === false }))
            }
            title={audioEnabled ? 'Silenciar som' : 'Ativar som'}
            aria-label={audioEnabled ? 'Silenciar som' : 'Ativar som'}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/12 border border-white/15 text-purple-100 flex items-center justify-center shrink-0 transition-colors"
          >
            {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-300" />}
          </button>
          <button
            type="button"
            disabled={vsBot && battle.turno === 2}
            onClick={handlePassTurn}
            className="h-8 px-3.5 rounded-lg text-xs font-bold text-white border border-rose-400/60 bg-gradient-to-r from-[#b80043] to-[#6b0068] hover:brightness-115 disabled:opacity-50 truncate inline-flex items-center gap-1.5 shadow-sm transition-all"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {vsBot && battle.turno === 2
                ? `Bot jogando...`
                : `Vez de ${activePlayerName} · Passar`}
            </span>
          </button>
          <span className="hidden sm:inline text-[11px] font-mono tabular-nums px-2 py-0.5 rounded bg-white/5 border border-white/10 text-purple-200/80">
            Rodada {battle.rodada}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {vsBot && (
            <AccessibleTooltip
              title="Bot Tático com Gemma (IA)"
              content={
                aiAvailable
                  ? 'Alterna entre bot local e decisões táticas com Gemma 3.'
                  : 'Requer GEMINI_API_KEY configurada nos Segredos do servidor.'
              }
              side="bottom"
            >
              <button
                type="button"
                disabled={!aiAvailable}
                onClick={() => setAiGemmaEnabled((v) => !v)}
                aria-pressed={aiGemmaEnabled && aiAvailable}
                className={`h-7 px-2.5 rounded-md text-[11px] font-semibold border inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  !aiAvailable
                    ? 'bg-white/5 border-white/10 text-purple-200/40 opacity-55 cursor-not-allowed'
                    : aiGemmaEnabled
                      ? 'bg-violet-600/40 border-violet-300/75 text-violet-100 cursor-pointer'
                      : 'bg-white/5 border-white/15 text-purple-100/80 hover:text-white hover:bg-white/10 cursor-pointer'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden md:inline">IA (Gemma): {aiGemmaEnabled && aiAvailable ? 'On' : 'Off'}</span>
              </button>
            </AccessibleTooltip>
          )}
          <button
            type="button"
            onClick={() => setVsBot((v) => !v)}
            title="Alternar controle automático do Jogador 2 pelo Bot"
            className={`h-7 px-2.5 rounded-md text-[11px] font-semibold border inline-flex items-center gap-1 transition-colors ${
              vsBot
                ? 'bg-fuchsia-600/35 border-fuchsia-400/70 text-fuchsia-100'
                : 'bg-white/5 border-white/15 text-purple-100/80 hover:text-white hover:bg-white/10'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{vsBot ? 'Bot ON' : 'Bot OFF'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTurnLogOpen((o) => !o)}
            title="Alternar Histórico de Jogadas"
            className={`h-7 px-2.5 rounded-md text-[11px] font-semibold border inline-flex items-center gap-1 transition-colors ${
              turnLogOpen
                ? 'bg-rose-600/30 border-rose-400/60 text-rose-100'
                : 'bg-white/5 border-white/15 text-purple-100/80 hover:text-white hover:bg-white/10'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Histórico</span>
            <span className="font-mono text-[10px] opacity-80">({turnLog.length})</span>
            {turnLogOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          <img
            src={ARK_TITLE_LOGO_IMG}
            alt="Arkanyamon"
            className="h-6 object-contain hidden lg:block ml-1"
          />
          <button
            type="button"
            onClick={() => {
              setBattle(null);
              setVictoryModalOpen(false);
            }}
            title="Sair para seleção de duelistas"
            className="h-7 px-2.5 rounded-md text-[11px] font-medium text-purple-100/80 hover:text-white bg-white/5 hover:bg-white/10 border border-white/15"
          >
            Sair
          </button>
        </div>
      </div>

      <style>{`
        @keyframes arkBurstRing {
          0% { transform: scale(0.35); opacity: 0.95; }
          100% { transform: scale(2.8); opacity: 0; }
        }
        @keyframes arkBurstSpark {
          0% { transform: translate(0, 0) scale(1.1); opacity: 1; }
          100% { transform: translate(var(--ark-tx), var(--ark-ty)) scale(0.2); opacity: 0; }
        }
      `}</style>

      {/* Collapsible Visual Turn Log (Histórico Visual de Turnos) */}
      {turnLogOpen && (
        <div className="px-3 pt-2 shrink-0">
          <div className="max-w-[1400px] mx-auto rounded-xl bg-[#11020d]/90 border border-white/15 overflow-hidden">
            <div className="px-3 py-1.5 border-b border-white/10 flex items-center justify-between text-[10.5px] text-purple-200/80">
              <span className="font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
                <ScrollText className="w-3 h-3 text-fuchsia-400" />
                Histórico Visual de Turnos
              </span>
              <span className="font-mono tabular-nums opacity-75">
                {turnLog.length} evento(s) · Rodada {battle.rodada}
              </span>
            </div>
            <div
              ref={logListRef}
              className="max-h-24 overflow-y-auto px-3 py-1.5 space-y-1 text-[11px]"
            >
              {turnLog.map((entry) => {
                const pillStyle =
                  entry.kind === 'atk'
                    ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                    : entry.kind === 'hab'
                      ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                      : entry.kind === 'sup'
                        ? 'bg-fuchsia-500/20 border-fuchsia-400/40 text-fuchsia-200'
                        : entry.kind === 'swap'
                          ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                          : entry.kind === 'turn'
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                            : 'bg-white/10 border-white/15 text-purple-200';
                const kindLabel =
                  entry.kind === 'atk'
                    ? 'ATK'
                    : entry.kind === 'hab'
                      ? 'HAB'
                      : entry.kind === 'sup'
                        ? 'SUP'
                        : entry.kind === 'swap'
                          ? 'TROCA'
                          : entry.kind === 'turn'
                            ? 'TURNO'
                            : 'INFO';
                return (
                  <div
                    key={entry.id}
                    className="flex items-center gap-1.5 leading-snug py-0.5 border-b border-white/5 last:border-b-0"
                  >
                    <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-white/5 text-purple-300/75 shrink-0 tabular-nums">
                      R{entry.rodada}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-extrabold tracking-wide shrink-0 ${pillStyle}`}
                    >
                      {entry.kind === 'atk' && <Swords className="w-2.5 h-2.5" />}
                      {entry.kind === 'hab' && <Sparkles className="w-2.5 h-2.5" />}
                      {entry.kind === 'sup' && <Shield className="w-2.5 h-2.5" />}
                      {entry.kind === 'swap' && <ArrowRightLeft className="w-2.5 h-2.5" />}
                      {entry.kind === 'turn' && <RotateCcw className="w-2.5 h-2.5" />}
                      {kindLabel}
                    </span>
                    <span className="font-bold text-white shrink-0">{entry.player}</span>
                    <span className="text-purple-100/85 truncate">{entry.text}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile player toggle */}
      <div className="flex lg:hidden gap-2 px-3 pt-2.5 shrink-0">
        {([1, 2] as const).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setMobileSide(n)}
            className={`flex-1 h-8 rounded-lg text-xs font-bold border transition-colors ${
              mobileSide === n
                ? 'bg-rose-600/80 border-rose-400 text-white'
                : 'bg-black/40 border-white/15 text-purple-100/75'
            }`}
          >
            {battle[n].perfil.nome} {battle.turno === n ? '•' : ''}
          </button>
        ))}
      </div>

      {/* Dual arena grid */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3">
        <div className="max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {renderPlayerZone(1)}
          {renderPlayerZone(2)}
        </div>
      </div>

      {/* Floating event banner */}
      {banner && (
        <div
          role="status"
          aria-live="polite"
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-[90%] px-4 py-2 rounded-xl bg-[#240318]/95 border border-purple-200/60 text-white text-xs sm:text-sm font-bold text-center shadow-2xl"
        >
          {banner}
        </div>
      )}

      {/* Arena settings modal (Esc) */}
      {configOpen && (
        <div
          onClick={() => setConfigOpen(false)}
          className="absolute inset-0 z-40 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#180312] border border-white/20 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Opções do duelo</h3>
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="p-1 rounded-md text-purple-200/70 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="h-9 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#d8004c] to-[#8a0082]"
              >
                Continuar
              </button>
              <button
                type="button"
                onClick={() => p1Account && startBattle(p1Account, p2Account, vsBot)}
                className="h-9 rounded-lg text-xs font-semibold text-purple-100 bg-white/5 hover:bg-white/10 border border-white/15 inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reiniciar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfigOpen(false);
                  setBattle(null);
                  onOpenDecks();
                }}
                className="h-9 rounded-lg text-xs font-semibold text-purple-100 bg-white/5 hover:bg-white/10 border border-white/15"
              >
                Ir para decks
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfigOpen(false);
                  setBattle(null);
                }}
                className="h-9 rounded-lg text-xs font-semibold text-purple-100 bg-white/5 hover:bg-white/10 border border-white/15"
              >
                Trocar duelistas
              </button>
            </div>

            {/* Volume */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <label className="flex items-center justify-between text-xs text-purple-100">
                <span>Volume dos efeitos</span>
                <span className="font-mono tabular-nums">{Math.round(audioVolume * 100)}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audioVolume * 100)}
                onChange={(e) =>
                  onUpdateData((prev) => ({
                    ...prev,
                    audioVolume: Number(e.target.value) / 100,
                    audioEnabled: Number(e.target.value) > 0,
                  }))
                }
                className="w-full accent-rose-500"
              />
            </div>

            {/* Per-player tray colors */}
            <div className="space-y-3 pt-2 border-t border-white/10">
              {([1, 2] as const).map((n) => {
                const prof = battle[n].perfil;
                return (
                  <div key={n} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">Bandeja · {prof.nome}</span>
                      <span className="text-[10px] text-purple-200/60">Salvo na conta</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {ARK_TRAY_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          title={c.nome}
                          onClick={() => setAccountTrayColor(prof.accountId, c.hex)}
                          className={`w-6 h-6 rounded-md border ${
                            prof.corTema.toLowerCase() === c.hex
                              ? 'border-white scale-110'
                              : 'border-white/25'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={prof.corTema}
                        onChange={(e) => setAccountTrayColor(prof.accountId, e.target.value)}
                        title="Cor livre"
                        className="w-6 h-6 rounded bg-transparent border border-white/25 cursor-pointer"
                      />
                    </div>
                  </div>
                );
              })}

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-white block">Fundo da arena</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {ARK_ARENA_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.nome}
                      onClick={() => onUpdateData((prev) => ({ ...prev, arenaAccent: c.hex }))}
                      className={`w-6 h-6 rounded-md border ${
                        arenaAccent.toLowerCase() === c.hex
                          ? 'border-white scale-110'
                          : 'border-white/25'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Victory modal — ZERO points, ZERO levels */}
      {victoryModalOpen && battle.vencedor && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#1a0313] border border-rose-400/50 p-6 text-center space-y-4 shadow-2xl">
            <img
              src={ARK_TITLE_LOGO_IMG}
              alt="Arkanyamon"
              className="h-10 mx-auto object-contain"
            />
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-white">
                {battle[battle.vencedor].perfil.nome} venceu!
              </h2>
              <p className="text-xs text-purple-200/75">
                Duelo concluído em {battle.rodada} rodada(s).
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => p1Account && startBattle(p1Account, p2Account, vsBot)}
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-[#d8004c] to-[#8a0082] hover:brightness-110"
              >
                Revanche
              </button>
              <button
                type="button"
                onClick={() => {
                  setVictoryModalOpen(false);
                  setBattle(null);
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-purple-100 bg-white/5 hover:bg-white/10 border border-white/15"
              >
                Voltar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
