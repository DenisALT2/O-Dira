import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  CharacterAvatar,
  CharacterChatMessage,
  CharacterChatModelId,
  CharacterChatSession,
  VaultNote,
  WorldBibleEntry,
  WorldLocation,
} from '../../../../../core/types/vault';
import { generateId } from '../../../../../shared/utils/vaultLogic';
import {
  DEFAULT_ROLEPLAY_MODEL,
  formatChatExportToProse,
  formatRoleplaySegments,
  getActiveSwipeText,
  ROLEPLAY_MODEL_OPTIONS,
} from '../../../../../shared/utils/characterChatLogic';
import { sendCharacterChatTurn } from '../../../../../services/characterChatService';
import { AvatarSvg } from '../../../../visual/modes/novo/tabs/avatar/AvatarSvg';
import { AccessibleTooltip } from '../../../../../shared/ui';

interface CharacterChatPanelProps {
  character: VaultNote;
  linkedAvatar: CharacterAvatar | null;
  allNotes: VaultNote[];
  locations?: WorldLocation[];
  bibleEntries: WorldBibleEntry[];
  onUpdateCharacterChats: (chats: CharacterChatSession[]) => void;
  onExportToWordCraft?: (title: string, body: string) => void;
  onBackToSheet: () => void;
  onNotify: (msg: string) => void;
}

function buildGreetingMessage(character: VaultNote): CharacterChatMessage {
  const greeting =
    character.characterProfile?.roleplayGreeting?.trim() ||
    `*${character.title || 'A personagem'} observa você em silêncio por um instante antes de falar.* "Diga o que veio fazer aqui."`;
  return {
    id: generateId('cmsg'),
    role: 'model',
    swipes: [greeting],
    activeSwipeIndex: 0,
    createdAt: new Date().toISOString(),
  };
}

function createFreshSession(
  character: VaultNote,
  model: CharacterChatModelId = DEFAULT_ROLEPLAY_MODEL
): CharacterChatSession {
  return {
    id: generateId('csess'),
    characterNoteId: character.id,
    scenario: '',
    model,
    messages: [buildGreetingMessage(character)],
    updatedAt: new Date().toISOString(),
  };
}

export function CharacterChatPanel({
  character,
  linkedAvatar,
  allNotes,
  locations = [],
  bibleEntries,
  onUpdateCharacterChats,
  onExportToWordCraft,
  onBackToSheet,
  onNotify,
}: CharacterChatPanelProps) {
  const sessions = useMemo(() => character.characterChats || [], [character.characterChats]);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => sessions[0]?.id || '');
  const [composer, setComposer] = useState('');
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [lastAnsweredModel, setLastAnsweredModel] = useState<CharacterChatModelId | null>(null);

  // Inline message editing
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');

  const resolvedLocations = useMemo<WorldLocation[]>(() => {
    const bibleLocs: WorldLocation[] = bibleEntries
      .filter((e) => e.category === 'local')
      .map((e) => ({
        id: e.id,
        universeId: e.universeId,
        name: e.title,
        region: e.locationMeta?.region || '',
        kind: e.locationMeta?.kind || '',
        climate: e.locationMeta?.climate,
        population: e.locationMeta?.population,
        government: e.locationMeta?.government,
        summary: e.summary,
        lore: e.lore,
        coverImage: e.coverImage,
        parentLocationId: e.locationMeta?.parentLocationId ?? null,
        linkedMapId: e.locationMeta?.linkedMapId,
        linkedNoteIds: e.linkedNoteIds || [],
        tags: e.tags || [],
        folder: e.folder,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
      }));
    const seen = new Set(bibleLocs.map((l) => l.id));
    return [...bibleLocs, ...locations.filter((l) => !seen.has(l.id))];
  }, [bibleEntries, locations]);

  const scrollRef = useRef<HTMLDivElement>(null);

  // Ensure an active session always exists for this character
  const activeSession = useMemo<CharacterChatSession>(() => {
    const found = sessions.find((s) => s.id === activeSessionId) || sessions[0];
    if (found) return found;
    return createFreshSession(character);
  }, [sessions, activeSessionId, character]);

  useEffect(() => {
    if (sessions.length === 0) {
      const fresh = createFreshSession(character);
      setActiveSessionId(fresh.id);
      onUpdateCharacterChats([fresh]);
    } else if (!sessions.some((s) => s.id === activeSessionId)) {
      setActiveSessionId(sessions[0].id);
    }
  }, [character, sessions, activeSessionId, onUpdateCharacterChats]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [activeSession.messages.length, sending]);

  const commitSession = (updater: (cur: CharacterChatSession) => CharacterChatSession) => {
    const base = sessions.length > 0 ? sessions : [activeSession];
    const exists = base.some((s) => s.id === activeSession.id);
    const updated = {
      ...updater(activeSession),
      updatedAt: new Date().toISOString(),
    };
    const nextList = exists
      ? base.map((s) => (s.id === activeSession.id ? updated : s))
      : [updated, ...base];
    onUpdateCharacterChats(nextList);
  };

  const handleNewConversation = () => {
    const fresh = createFreshSession(character, activeSession.model);
    onUpdateCharacterChats([fresh, ...sessions]);
    setActiveSessionId(fresh.id);
    setErrorBanner('');
    setEditingMsgId(null);
    onNotify('Nova conversa iniciada.');
  };

  const handleSend = async () => {
    const text = composer.trim();
    if (!text || sending) return;

    const userMsg: CharacterChatMessage = {
      id: generateId('cmsg'),
      role: 'user',
      swipes: [text],
      activeSwipeIndex: 0,
      createdAt: new Date().toISOString(),
    };

    const historyWithUser = [...activeSession.messages, userMsg];
    commitSession((cur) => ({ ...cur, messages: historyWithUser }));
    setComposer('');
    setSending(true);
    setErrorBanner('');

    try {
      const result = await sendCharacterChatTurn({
        character,
        allNotes,
        locations: resolvedLocations,
        bibleEntries,
        scenario: activeSession.scenario,
        model: activeSession.model,
        history: activeSession.messages,
        latestUserMessage: text,
      });

      const botMsg: CharacterChatMessage = {
        id: generateId('cmsg'),
        role: 'model',
        swipes: [result.replyText],
        activeSwipeIndex: 0,
        modelUsed: result.modelUsed,
        createdAt: new Date().toISOString(),
      };

      setLastAnsweredModel(result.modelUsed);
      commitSession((cur) => ({
        ...cur,
        messages: [...historyWithUser, botMsg],
      }));
      if (result.retriedFrom429) {
        onNotify(`Limite 429 detectado — respondido automaticamente com ${result.modelUsed}.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao gerar resposta.';
      setErrorBanner(msg);
    } finally {
      setSending(false);
    }
  };

  const handleRegenerateMessage = async (msgIndex: number) => {
    if (sending) return;
    const targetMsg = activeSession.messages[msgIndex];
    if (!targetMsg || targetMsg.role !== 'model') return;

    const priorHistory = activeSession.messages.slice(0, msgIndex);
    setSending(true);
    setErrorBanner('');

    try {
      const result = await sendCharacterChatTurn({
        character,
        allNotes,
        locations: resolvedLocations,
        bibleEntries,
        scenario: activeSession.scenario,
        model: activeSession.model,
        history: priorHistory,
      });

      setLastAnsweredModel(result.modelUsed);
      commitSession((cur) => ({
        ...cur,
        messages: cur.messages.map((m, idx) =>
          idx === msgIndex
            ? {
                ...m,
                swipes: [...m.swipes, result.replyText],
                activeSwipeIndex: m.swipes.length,
                modelUsed: result.modelUsed,
              }
            : m
        ),
      }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao regenerar resposta.');
    } finally {
      setSending(false);
    }
  };

  const handleSwipe = (msgId: string, delta: -1 | 1) => {
    commitSession((cur) => ({
      ...cur,
      messages: cur.messages.map((m) => {
        if (m.id !== msgId || m.swipes.length <= 1) return m;
        const nextIdx = (m.activeSwipeIndex + delta + m.swipes.length) % m.swipes.length;
        return { ...m, activeSwipeIndex: nextIdx };
      }),
    }));
  };

  const handleSaveEditedMessage = (msgId: string) => {
    const clean = editingDraft.trim();
    if (!clean) return;
    commitSession((cur) => ({
      ...cur,
      messages: cur.messages.map((m) => {
        if (m.id !== msgId) return m;
        const nextSwipes = [...m.swipes];
        nextSwipes[m.activeSwipeIndex] = clean;
        return { ...m, swipes: nextSwipes };
      }),
    }));
    setEditingMsgId(null);
    setEditingDraft('');
  };

  const handleRewindHere = (msgIndex: number) => {
    if (msgIndex === 0) {
      commitSession((cur) => ({
        ...cur,
        messages: [cur.messages[0]],
      }));
      return;
    }
    commitSession((cur) => ({
      ...cur,
      messages: cur.messages.slice(0, msgIndex),
    }));
    onNotify('Conversa rebobinada.');
  };

  const handleExportToWordCraft = () => {
    if (!onExportToWordCraft) return;
    const prose = formatChatExportToProse(
      character.title,
      activeSession.scenario,
      activeSession.messages
    );
    onExportToWordCraft(`Cena — ${character.title}`, prose);
  };

  const portraitUrl = character.customAvatarUrl || character.coverImage || linkedAvatar?.previewDataUrl;

  return (
    <div className="flex flex-col h-full min-h-0 bg-transparent">
      {/* Compact Header */}
      <div className="px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <AccessibleTooltip content="Voltar para a ficha do personagem" side="bottom">
            <button
              type="button"
              onClick={onBackToSheet}
              aria-label="Voltar para a ficha"
              className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>

          <div className="w-9 h-9 rounded-lg overflow-hidden border border-[var(--cg-border)] bg-[var(--cg-bg)] shrink-0 flex items-center justify-center">
            {portraitUrl ? (
              <img src={portraitUrl} alt={character.title} className="w-full h-full object-cover object-top" />
            ) : linkedAvatar ? (
              <AvatarSvg config={linkedAvatar.config} name={character.title} className="w-full h-full" />
            ) : (
              <User className="w-4 h-4 text-[var(--cg-ink-muted)]" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                {character.title}
              </span>
              <Sparkles className="w-3 h-3 text-[var(--cg-accent-text)] shrink-0" />
            </div>
            <div className="text-[10px] text-[var(--cg-ink-muted)] truncate">
              {character.properties.papel || 'Roleplay em tempo real'}
              {lastAnsweredModel ? ` · Última resp.: ${lastAnsweredModel}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <AccessibleTooltip content="Selecionar modelo de interpretação (alterna no 429)" side="bottom">
            <select
              aria-label="Modelo de IA do roleplay"
              value={activeSession.model}
              onChange={(e) =>
                commitSession((cur) => ({
                  ...cur,
                  model: e.target.value as CharacterChatModelId,
                }))
              }
              className="px-2 py-1 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            >
              {ROLEPLAY_MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </AccessibleTooltip>

          {sessions.length > 1 && (
            <select
              aria-label="Selecionar sessão de conversa"
              value={activeSession.id}
              onChange={(e) => setActiveSessionId(e.target.value)}
              className="px-2 py-1 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)]"
            >
              {sessions.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  Cena {sessions.length - idx} ({s.messages.length} msgs)
                </option>
              ))}
            </select>
          )}

          <AccessibleTooltip content="Iniciar nova conversa limpa com a saudação" side="bottom">
            <button
              type="button"
              onClick={handleNewConversation}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-[var(--cg-accent)] text-xs text-[var(--cg-ink)] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nova Conversa</span>
            </button>
          </AccessibleTooltip>

          {onExportToWordCraft && (
            <AccessibleTooltip content="Criar capítulo/documento no WordCraft com este diálogo" side="bottom">
              <button
                type="button"
                onClick={handleExportToWordCraft}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-xs font-medium text-white whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Exportar WordCraft</span>
              </button>
            </AccessibleTooltip>
          )}
        </div>
      </div>

      {/* Scenario bar */}
      <div className="px-4 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-sidebar)] shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-[var(--cg-ink-muted)] shrink-0">
            Cenário da Cena:
          </span>
          <input
            type="text"
            value={activeSession.scenario}
            onChange={(e) => commitSession((cur) => ({ ...cur, scenario: e.target.value }))}
            placeholder="Onde e quando essa conversa acontece? (ex.: Taverna do Porto após a batalha)"
            className="flex-1 min-w-0 px-2.5 py-1 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
          />
        </div>
      </div>

      {/* Conversation messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        <div className="max-w-3xl mx-auto space-y-3">
          {activeSession.messages.map((msg, idx) => {
            const isBot = msg.role === 'model';
            const text = getActiveSwipeText(msg);
            const segments = formatRoleplaySegments(text);
            const isEditing = editingMsgId === msg.id;

            return (
              <div
                key={msg.id}
                className={`flex ${isBot ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`group max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed border ${
                    isBot
                      ? 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink)]'
                      : 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/35 text-[var(--cg-ink)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                      {isBot ? character.title : 'Você'}
                      {isBot && msg.modelUsed ? ` · ${msg.modelUsed.startsWith('gemma') ? 'Gemma 27B' : 'Gemini 2.5'}` : ''}
                    </span>

                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      {isBot && msg.swipes.length > 1 && (
                        <div className="inline-flex items-center gap-0.5 px-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[10px] font-mono tabular-nums">
                          <button
                            type="button"
                            onClick={() => handleSwipe(msg.id, -1)}
                            aria-label="Resposta anterior"
                            className="p-0.5 hover:text-[var(--cg-accent-text)]"
                          >
                            <ChevronLeft className="w-3 h-3" />
                          </button>
                          <span>
                            {msg.activeSwipeIndex + 1}/{msg.swipes.length}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSwipe(msg.id, 1)}
                            aria-label="Próxima resposta"
                            className="p-0.5 hover:text-[var(--cg-accent-text)]"
                          >
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                      {isBot && idx > 0 && (
                        <AccessibleTooltip content="Regenerar resposta alternativa (Swipe)" side="top">
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() => void handleRegenerateMessage(idx)}
                            aria-label="Regenerar resposta"
                            className="p-1 rounded hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                          >
                            <RefreshCw className="w-3 h-3" />
                          </button>
                        </AccessibleTooltip>
                      )}

                      <AccessibleTooltip content="Editar mensagem" side="top">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMsgId(msg.id);
                            setEditingDraft(text);
                          }}
                          aria-label="Editar mensagem"
                          className="p-1 rounded hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      </AccessibleTooltip>

                      <AccessibleTooltip
                        content={idx === 0 ? 'Resetar diálogo' : 'Excluir / Rebobinar até aqui'}
                        side="top"
                      >
                        <button
                          type="button"
                          onClick={() => handleRewindHere(idx)}
                          aria-label="Excluir ou rebobinar até aqui"
                          className="p-1 rounded hover:bg-rose-500/15 text-[var(--cg-ink-muted)] hover:text-rose-400"
                        >
                          {idx === 0 ? <RotateCcw className="w-3 h-3" /> : <Trash2 className="w-3 h-3" />}
                        </button>
                      </AccessibleTooltip>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-1.5">
                      <textarea
                        rows={3}
                        value={editingDraft}
                        onChange={(e) => setEditingDraft(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs rounded bg-[var(--cg-bg)] border border-[var(--cg-accent)] text-[var(--cg-ink)] focus:outline-none"
                      />
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingMsgId(null)}
                          className="px-2 py-0.5 rounded text-[11px] text-[var(--cg-ink-muted)]"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEditedMessage(msg.id)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--cg-accent)] text-white text-[11px]"
                        >
                          <Check className="w-3 h-3" />
                          <span>Salvar</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="whitespace-pre-wrap">
                      {segments.map((seg, sIdx) =>
                        seg.kind === 'action' ? (
                          <em key={sIdx} className="italic text-[var(--cg-accent-text)] opacity-90 pr-0.5">
                            *{seg.text}*
                          </em>
                        ) : (
                          <span key={sIdx}>{seg.text}</span>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-3.5 py-2 text-xs bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] italic">
                {character.title} está respondendo...
              </div>
            </div>
          )}

          {errorBanner && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between gap-2">
              <span>{errorBanner}</span>
              <button type="button" onClick={() => setErrorBanner('')} aria-label="Fechar erro">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="px-4 py-3 border-t border-[var(--cg-border)] bg-[var(--cg-surface)] shrink-0">
        <div className="max-w-3xl mx-auto flex items-end gap-2">
          <textarea
            rows={2}
            value={composer}
            onChange={(e) => setComposer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={`Fale ou faça uma ação com *asteriscos* para ${character.title}...`}
            className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-none"
          />
          <button
            type="button"
            disabled={sending || !composer.trim()}
            onClick={() => void handleSend()}
            aria-label="Enviar mensagem"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] disabled:opacity-45 text-white text-xs font-medium shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Enviar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
