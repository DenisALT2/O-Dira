import { CollapsibleInspectorPanel } from '../../components/ui';
import { useState } from 'react';
import {
  Dices,
  Eye,
  FileText,
  Music2,
  Play,
  Plus,
  Send,
  SkipForward,
  Swords,
  Trash2,
} from 'lucide-react';
import type {
  RpgChatMessage,
  RpgHandout,
  RpgInitiativeItem,
  RpgRole,
  RpgToken,
} from '../../types/rpg';
import type { MusicTrack, SfxAudioItem } from '../../types/vault';
import { generateId } from '../../utils/vaultLogic';
import { playUiSound } from '../../services/uiSoundService';

const QUICK_DICE = ['1d4', '1d6', '1d8', '1d10', '1d12', '1d20', '1d100'];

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
  onSendChat: (text: string) => void;
  onUpdateInitiative: (items: RpgInitiativeItem[], activeIdx: number, round: number) => void;
  onCreateHandout: (handout: RpgHandout) => void;
  onProjectHandout: (handout: RpgHandout) => void;
  onTriggerAudioCue: (label: string, url?: string) => void;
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
  onSendChat,
  onUpdateInitiative,
  onCreateHandout,
  onProjectHandout,
  onTriggerAudioCue,
}: RpgCombatSidebarProps) {
  const [tab, setTab] = useState<'chat' | 'init' | 'handouts' | 'audio'>('chat');
  const [input, setInput] = useState('');
  const [newHandoutTitle, setNewHandoutTitle] = useState('');
  const [newHandoutText, setNewHandoutText] = useState('');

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

      {/* Tab 1: Dice & Chat */}
      {tab === 'chat' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Quick Dice Bar */}
          <div className="p-2 border-b border-[var(--cg-border)] flex flex-wrap gap-1 bg-[var(--cg-bg)]/40">
            {QUICK_DICE.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onRoll(role === 'gm' ? 'Mestre' : 'Jogador', d)}
                className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-rose-500/25 hover:text-rose-200 text-[11px] font-mono font-semibold text-[var(--cg-ink)] transition"
              >
                {d.replace(/^1/, '')}
              </button>
            ))}
          </div>

          {/* Chat Log */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {chatLog
              .filter((m) => !m.roll?.gmOnly || role === 'gm')
              .map((msg) => (
                <div
                  key={msg.id}
                  className={`p-2.5 rounded-xl border text-xs ${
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
                      <span className="text-lg font-extrabold font-mono text-[var(--cg-ink)]">
                        {msg.roll.total}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[var(--cg-ink)] whitespace-pre-wrap">{msg.text}</div>
                  )}
                </div>
              ))}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmitChat}
            className="p-2 border-t border-[var(--cg-border)] flex items-center gap-1.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="/r 1d20+5, /gmroll 1d20 ou msg..."
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            />
            <button
              type="submit"
              aria-label="Enviar"
              className="p-2 rounded-lg bg-[var(--cg-accent)] text-black hover:opacity-90"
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

      {/* Tab 4: GM Soundboard */}
      {tab === 'audio' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 gap-3 overflow-y-auto">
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
