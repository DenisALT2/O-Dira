import { AccessibleTooltip, CollapsibleInspectorPanel } from '../../components/ui';
import { useMemo, useState } from 'react';
import {
  Dices,
  Eye,
  EyeOff,
  FileText,
  History,
  Lock,
  Music2,
  Play,
  Plus,
  RefreshCw,
  Send,
  SkipForward,
  Swords,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {
  RpgChatMessage,
  RpgDiceRollDie,
  RpgHandout,
  RpgInitiativeItem,
  RpgRole,
  RpgToken,
} from '../../types/rpg';
import type { MusicTrack, SfxAudioItem } from '../../types/vault';
import { generateId } from '../../utils/vaultLogic';
import { playUiSound } from '../../services/uiSoundService';
import { MidiAndVoiceRack } from '../musico/MidiAndVoiceRack';

const QUICK_DICE = [
  { formula: '1d4', label: 'd4', accent: 'hover:bg-sky-500/25 hover:text-sky-200' },
  { formula: '1d6', label: 'd6', accent: 'hover:bg-emerald-500/25 hover:text-emerald-200' },
  { formula: '1d8', label: 'd8', accent: 'hover:bg-teal-500/25 hover:text-teal-200' },
  { formula: '1d10', label: 'd10', accent: 'hover:bg-amber-500/25 hover:text-amber-200' },
  { formula: '1d12', label: 'd12', accent: 'hover:bg-orange-500/25 hover:text-orange-200' },
  { formula: '1d20', label: 'd20', accent: 'hover:bg-rose-500/25 hover:text-rose-200' },
  { formula: '1d100', label: 'd%', accent: 'hover:bg-violet-500/25 hover:text-violet-200' },
];

export interface RpgCombatSidebarProps {
  role: RpgRole;
  chatLog: RpgChatMessage[];
  initiative: RpgInitiativeItem[];
  activeTurnIndex: number;
  roundNumber: number;
  handouts: RpgHandout[];
  mapTokens: RpgToken[];
  tracks: MusicTrack[];
  sfxItems: SfxAudioItem[];
  onRoll: (label: string, formula: string) => void;
  onUpdateRollMessage?: (msgId: string, updatedDice: RpgDiceRollDie[], newTotal: number, newBreakdown: string) => void;
  onSendChat: (text: string) => void;
  onUpdateInitiative: (items: RpgInitiativeItem[], activeIdx: number, round: number) => void;
  onCreateHandout: (handout: RpgHandout) => void;
  onProjectHandout: (handout: RpgHandout) => void;
  onTriggerAudioCue: (label: string, url?: string) => void;
  onNotify?: (msg: string) => void;
}

export function RpgCombatSidebar({
  role,
  chatLog,
  initiative,
  activeTurnIndex,
  roundNumber,
  handouts,
  mapTokens,
  tracks,
  sfxItems,
  onRoll,
  onUpdateRollMessage,
  onSendChat,
  onUpdateInitiative,
  onCreateHandout,
  onProjectHandout,
  onTriggerAudioCue,
  onNotify,
}: RpgCombatSidebarProps) {
  const [tab, setTab] = useState<'chat' | 'init' | 'handouts' | 'audio'>('chat');
  const [input, setInput] = useState('');
  const [gmSecretRoll, setGmSecretRoll] = useState(false);
  const [lockedDice, setLockedDice] = useState<Record<string, boolean>>({});
  const [flashMsgId, setFlashMsgId] = useState<string | null>(null);
  const [newHandoutTitle, setNewHandoutTitle] = useState('');
  const [newHandoutText, setNewHandoutText] = useState('');

  const recentFormulas = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (let i = chatLog.length - 1; i >= 0 && list.length < 6; i -= 1) {
      const f = chatLog[i]?.roll?.formula?.trim();
      if (f && !seen.has(f)) {
        seen.add(f);
        list.push(f);
      }
    }
    return list;
  }, [chatLog]);

  const dispatchRoll = (formula: string) => {
    const clean = formula.trim();
    if (!clean) return;
    const isAlreadyPrefixed = /^\/(r|roll|gmroll|gmr)\b/i.test(clean);
    const finalFormula =
      !isAlreadyPrefixed && role === 'gm' && gmSecretRoll ? `/gmroll ${clean}` : clean;
    onRoll(role === 'gm' ? 'Mestre' : 'Jogador', finalFormula);
  };

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = input.trim();
    if (!raw) return;
    if (/^\/(r|roll|gmroll|gmr)\b/i.test(raw)) {
      onRoll(role === 'gm' ? 'Mestre' : 'Jogador', raw);
    } else {
      onSendChat(raw);
    }
    setInput('');
  };

  const handleRerollUnlocked = (msg: RpgChatMessage) => {
    if (!msg.roll?.dice || msg.roll.dice.length === 0 || !onUpdateRollMessage) return;
    playUiSound('dice');
    const updatedDice: RpgDiceRollDie[] = msg.roll.dice.map((die) => {
      const lockKey = `${msg.id}:${die.id}`;
      if (lockedDice[lockKey]) return die;
      return {
        ...die,
        value: Math.floor(Math.random() * die.sides) + 1,
      };
    });
    const diceSum = updatedDice.reduce((acc, d) => (d.kept ? acc + d.sign * d.value : acc), 0);
    const flatBonus = msg.roll.flatBonus ?? 0;
    const newTotal = diceSum + flatBonus;
    const breakdownParts = updatedDice.map((d) => `${d.sign < 0 ? '-' : ''}[${d.value}]`);
    if (flatBonus !== 0) {
      breakdownParts.push(flatBonus > 0 ? `+ ${flatBonus}` : `- ${Math.abs(flatBonus)}`);
    }
    onUpdateRollMessage(msg.id, updatedDice, newTotal, breakdownParts.join(' '));
    setFlashMsgId(msg.id);
    window.setTimeout(() => setFlashMsgId((curr) => (curr === msg.id ? null : curr)), 600);
  };

  const handleNextTurn = () => {
    if (!initiative.length) return;
    playUiSound('click');
    const nextIdx = (activeTurnIndex + 1) % initiative.length;
    const nextRound = nextIdx === 0 ? roundNumber + 1 : roundNumber;
    onUpdateInitiative(initiative, nextIdx, nextRound);
  };

  const handleSyncFromTokens = () => {
    playUiSound('click');
    const items: RpgInitiativeItem[] = mapTokens
      .filter((t) => !t.hiddenFromPlayers || role === 'gm')
      .map((t) => ({
        id: generateId('init'),
        tokenId: t.id,
        name: t.name,
        initiative: Math.floor(Math.random() * 20) + 1,
        hp: t.hp,
        maxHp: t.maxHp,
        alignment: t.alignment,
        conditions: t.conditions,
      }))
      .sort((a, b) => b.initiative - a.initiative);
    onUpdateInitiative(items, 0, 1);
  };

  const visibleChatLog = useMemo(
    () => chatLog.filter((m) => !m.roll?.gmOnly || role === 'gm'),
    [chatLog, role]
  );

  return (
    <CollapsibleInspectorPanel title="Combate & Iniciativa" side="right" widthClass="w-80" storageKey="odira_panel_rpg_combat"><div className="flex flex-col h-full">
      {/* Tabs */}
      <div className="grid grid-cols-4 border-b border-[var(--cg-border)] bg-[var(--cg-bg)]/60 text-[11px] font-semibold">
        {(
          [
            { id: 'chat', label: 'Dados', icon: Dices },
            { id: 'init', label: 'Turnos', icon: Swords },
            { id: 'handouts', label: 'Pistas', icon: FileText },
            { id: 'audio', label: 'Som', icon: Music2 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                playUiSound('click');
                setTab(t.id);
              }}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition ${
                active
                  ? 'border-[var(--cg-accent)] text-[var(--cg-accent)] bg-white/[0.03]'
                  : 'border-transparent text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Dice Tray 2.0 & Chat */}
      {tab === 'chat' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Quick Dice Tray + Secret GM Toggle */}
          <div className="p-2 border-b border-[var(--cg-border)] bg-[var(--cg-bg)]/40 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <div className="flex flex-wrap gap-1">
                {QUICK_DICE.map((d) => (
                  <button
                    key={d.formula}
                    type="button"
                    onClick={() => dispatchRoll(d.formula)}
                    className={`px-2 py-1 rounded-md bg-white/[0.06] ${d.accent} text-[11px] font-mono font-semibold text-[var(--cg-ink)] transition active:scale-95`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              {role === 'gm' && (
                <AccessibleTooltip
                  content={gmSecretRoll ? 'Rolagem Secreta do Mestre ativa' : 'Ativar Rolagem Secreta do Mestre'}
                  side="left"
                >
                  <button
                    type="button"
                    aria-label="Alternar rolagem secreta do Mestre"
                    aria-pressed={gmSecretRoll}
                    onClick={() => {
                      playUiSound('toggle');
                      setGmSecretRoll((v) => !v);
                    }}
                    className={`p-1.5 rounded-md border text-[10px] font-semibold transition shrink-0 ${
                      gmSecretRoll
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                        : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    {gmSecretRoll ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </AccessibleTooltip>
              )}
            </div>

            {/* Recent Rolls (1-click repeat) */}
            {recentFormulas.length > 0 && (
              <div className="flex items-center gap-1 overflow-x-auto pt-0.5">
                <History className="w-3 h-3 text-[var(--cg-ink-muted)] shrink-0" />
                {recentFormulas.map((formula) => (
                  <button
                    key={formula}
                    type="button"
                    onClick={() => dispatchRoll(formula)}
                    title={`Repetir ${formula}`}
                    className="px-1.5 py-0.5 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-[10px] font-mono text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] shrink-0 transition"
                  >
                    {formula}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Chat Log */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {visibleChatLog.map((msg, idx) => {
              const isLatestRoll = Boolean(msg.roll) && idx === visibleChatLog.length - 1;
              const isFlashing = flashMsgId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`p-2.5 rounded-xl border text-xs transition-all duration-300 ${
                    isFlashing ? 'ring-2 ring-[var(--cg-accent)] scale-[1.01]' : ''
                  } ${
                    msg.roll?.isCrit
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : msg.roll?.isFumble
                        ? 'border-rose-500/40 bg-rose-500/10'
                        : 'border-[var(--cg-border)] bg-[var(--cg-bg)]/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] text-[var(--cg-ink-muted)] mb-1">
                    <span className="font-semibold text-[var(--cg-ink)]">{msg.sender}</span>
                    {msg.roll?.gmOnly && (
                      <span className="text-amber-300 font-semibold">Secreto (GM)</span>
                    )}
                  </div>
                  {msg.roll ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] text-[var(--cg-ink-muted)] truncate">
                            {msg.roll.formula} → {msg.roll.breakdown}
                          </div>
                          {msg.roll.isCrit && (
                            <span className="text-[10px] font-bold text-emerald-300">CRÍTICO!</span>
                          )}
                          {msg.roll.isFumble && (
                            <span className="text-[10px] font-bold text-rose-300">DESASTRE!</span>
                          )}
                        </div>
                        <span
                          className={`text-lg font-extrabold font-mono tabular-nums transition-transform ${
                            isLatestRoll ? 'text-[var(--cg-accent)] scale-105' : 'text-[var(--cg-ink)]'
                          }`}
                        >
                          {msg.roll.total}
                        </span>
                      </div>

                      {/* Individual dice lock / reroll */}
                      {msg.roll.dice && msg.roll.dice.length > 0 && onUpdateRollMessage && (
                        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/[0.06]">
                          {msg.roll.dice.map((die) => {
                            const lockKey = `${msg.id}:${die.id}`;
                            const locked = Boolean(lockedDice[lockKey]);
                            return (
                              <button
                                key={die.id}
                                type="button"
                                onClick={() =>
                                  setLockedDice((prev) => ({ ...prev, [lockKey]: !prev[lockKey] }))
                                }
                                title={locked ? 'Destravar dado' : 'Travar dado (não rerrola)'}
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono border transition ${
                                  locked
                                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                                    : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]'
                                } ${!die.kept ? 'opacity-45 line-through' : ''}`}
                              >
                                {locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5 opacity-60" />}
                                <span>d{die.sides}:{die.value}</span>
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => handleRerollUnlocked(msg)}
                            className="ml-auto inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[10px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition"
                          >
                            <RefreshCw className="w-2.5 h-2.5" />
                            <span>Rerrolar</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-[var(--cg-ink)] whitespace-pre-wrap">{msg.text}</div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Input — padded above floating Global Chat / Mini-Player */}
          <form
            onSubmit={handleSubmitChat}
            className="relative z-30 p-2 pb-16 border-t border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center gap-1.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="/r 1d20+5, /gmroll 1d20 ou msg..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            />
            <button
              type="submit"
              aria-label="Enviar"
              className="p-2 rounded-lg bg-[var(--cg-accent)] text-black hover:opacity-90 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Tab 2: Turn Tracker */}
      {tab === 'init' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 gap-2.5 overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--cg-ink)]">
              Rodada #{roundNumber}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleSyncFromTokens}
                className="px-2 py-1 rounded-lg border border-[var(--cg-border)] text-[11px] hover:bg-white/[0.06]"
              >
                Rolar Tokens
              </button>
              <button
                type="button"
                onClick={handleNextTurn}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--cg-accent)] text-black text-[11px] font-bold"
              >
                <SkipForward className="w-3 h-3" /> Próximo
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {initiative.map((item, idx) => {
              const isCurrent = idx === activeTurnIndex;
              return (
                <div
                  key={item.id}
                  className={`p-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                    isCurrent
                      ? 'border-[var(--cg-accent)] bg-[var(--cg-accent)]/15'
                      : 'border-[var(--cg-border)] bg-[var(--cg-bg)]/60'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-black/40 font-mono font-bold flex items-center justify-center text-[11px] text-[var(--cg-accent)]">
                      {item.initiative}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--cg-ink)] truncate">{item.name}</div>
                      <div className="text-[10px] text-[var(--cg-ink-muted)]">
                        HP {item.hp}/{item.maxHp}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateInitiative(
                        initiative.filter((x) => x.id !== item.id),
                        0,
                        roundNumber
                      )
                    }
                    aria-label="Remover da iniciativa"
                    className="text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Handouts */}
      {tab === 'handouts' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 gap-3 overflow-y-auto">
          {role === 'gm' && (
            <div className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 space-y-2">
              <input
                type="text"
                value={newHandoutTitle}
                onChange={(e) => setNewHandoutTitle(e.target.value)}
                placeholder="Título da pista / carta..."
                className="w-full px-2 py-1 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink)]"
              />
              <textarea
                value={newHandoutText}
                onChange={(e) => setNewHandoutText(e.target.value)}
                rows={2}
                placeholder="Conteúdo do handout..."
                className="w-full px-2 py-1 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink)]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newHandoutTitle.trim()) return;
                  onCreateHandout({
                    id: generateId('ho'),
                    title: newHandoutTitle.trim(),
                    kind: 'clue',
                    content: newHandoutText.trim(),
                    sharedWithPlayers: true,
                    createdAt: new Date().toISOString(),
                  });
                  setNewHandoutTitle('');
                  setNewHandoutText('');
                }}
                className="w-full py-1.5 rounded-lg bg-[var(--cg-accent)] text-black text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Criar Handout
              </button>
            </div>
          )}

          <div className="space-y-2">
            {handouts.map((ho) => (
              <div
                key={ho.id}
                className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--cg-ink)] truncate">{ho.title}</span>
                  <button
                    type="button"
                    onClick={() => onProjectHandout(ho)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--cg-accent)]/20 text-[var(--cg-accent)] text-[10px] font-semibold"
                  >
                    <Eye className="w-3 h-3" /> Exibir
                  </button>
                </div>
                <p className="text-[11px] text-[var(--cg-ink-muted)] line-clamp-2">{ho.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: GM Soundboard & Voz do Mestre */}
      {tab === 'audio' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 pb-16 gap-3 overflow-y-auto">
          <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 overflow-hidden">
            <MidiAndVoiceRack mode="rpg" onNotify={onNotify || (() => undefined)} />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--cg-ink-muted)]">
            Trilhas & SFX do Músico
          </div>
          {tracks.length === 0 && sfxItems.length === 0 ? (
            <div className="text-xs text-[var(--cg-ink-muted)]">
              Adicione faixas ou efeitos no módulo Músico para dispará-los na mesa.
            </div>
          ) : (
            <div className="space-y-1.5">
              {tracks.slice(0, 8).map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => onTriggerAudioCue(tr.title, tr.externalUrl)}
                  className="w-full p-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 hover:bg-emerald-500/15 flex items-center justify-between gap-2 text-xs text-left"
                >
                  <span className="truncate font-medium text-[var(--cg-ink)]">{tr.title}</span>
                  <Play className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                </button>
              ))}
              {sfxItems.slice(0, 8).map((sfx) => (
                <button
                  key={sfx.id}
                  type="button"
                  onClick={() => onTriggerAudioCue(`SFX: ${sfx.name}`, sfx.blobId)}
                  className="w-full p-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/60 hover:bg-amber-500/15 flex items-center justify-between gap-2 text-xs text-left"
                >
                  <span className="truncate font-medium text-[var(--cg-ink)]">🔊 {sfx.name}</span>
                  <Play className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div></CollapsibleInspectorPanel>
  );
}
