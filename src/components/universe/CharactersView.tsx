import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Link2,
  Palette,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserPlus,
} from 'lucide-react';
import type {
  CharacterAvatar,
  CharacterTopic,
  CrossModuleLink,
  VaultNote,
} from '../../types/vault';
import {
  findBacklinksForTarget,
  type BacklinkMatch,
} from '../../services/crossModuleService';
import { generateId } from '../../utils/vaultLogic';
import { AvatarSvg } from '../avatar/AvatarSvg';
import { CharacterStudioView } from '../avatar/CharacterStudioView';

interface CharactersViewProps {
  universeId: string;
  notes: VaultNote[];
  avatars: CharacterAvatar[];
  crossLinks?: CrossModuleLink[];
  onSelectNote?: (noteId: string) => void;
  onCreateCharacter: () => VaultNote;
  onUpdateNote: (id: string, patch: Partial<VaultNote>) => void;
  onDeleteNote: (id: string) => void;
  onSaveAvatar: (avatar: CharacterAvatar, isNew: boolean) => void;
  onDeleteAvatar: (id: string) => void;
  onApplyAvatarToNote: (noteId: string, previewDataUrl: string, avatarId?: string) => void;
  onNotify: (msg: string) => void;
}

const TOPIC_COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899', '#06B6D4'];

export function createDefaultCharacterTopics(): CharacterTopic[] {
  return [
    {
      id: generateId('ctop'),
      title: 'Identidade & Papel',
      color: '#3B82F6',
      collapsed: false,
      content: '',
      fields: [
        { id: generateId('cf'), label: 'Idade', value: '' },
        { id: generateId('cf'), label: 'Espécie / Origem', value: '' },
        { id: generateId('cf'), label: 'Papel na história', value: '' },
        { id: generateId('cf'), label: 'Afiliação', value: '' },
      ],
    },
    {
      id: generateId('ctop'),
      title: 'Aparência & Corpo',
      color: '#EC4899',
      collapsed: false,
      content: '',
      fields: [
        { id: generateId('cf'), label: 'Altura', value: '' },
        { id: generateId('cf'), label: 'Traços marcantes', value: '' },
        { id: generateId('cf'), label: 'Estilo de roupa', value: '' },
      ],
    },
    {
      id: generateId('ctop'),
      title: 'Personalidade & Motivações',
      color: '#8B5CF6',
      collapsed: true,
      content: '',
      fields: [
        { id: generateId('cf'), label: 'Virtudes', value: '' },
        { id: generateId('cf'), label: 'Defeitos / Medos', value: '' },
        { id: generateId('cf'), label: 'Objetivo central', value: '' },
      ],
    },
    {
      id: generateId('ctop'),
      title: 'História & Arcos',
      color: '#F59E0B',
      collapsed: true,
      content: '',
      fields: [],
    },
    {
      id: generateId('ctop'),
      title: 'Habilidades, Poderes & Inventário',
      color: '#10B981',
      collapsed: true,
      content: '',
      fields: [],
    },
    {
      id: generateId('ctop'),
      title: 'Relações & Vínculos',
      color: '#06B6D4',
      collapsed: true,
      content: '',
      fields: [],
    },
  ];
}

export function CharactersView({
  universeId,
  notes,
  avatars,
  crossLinks = [],
  onSelectNote,
  onCreateCharacter,
  onUpdateNote,
  onDeleteNote,
  onSaveAvatar,
  onDeleteAvatar,
  onApplyAvatarToNote,
  onNotify,
}: CharactersViewProps) {
  const characters = useMemo(
    () =>
      notes
        .filter((n) => n.type === 'personagem')
        .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')),
    [notes]
  );

  const [selectedId, setSelectedId] = useState<string>(characters[0]?.id || '');
  const [query, setQuery] = useState('');
  const [studioOpen, setStudioOpen] = useState(false);
  const [backlinksCollapsed, setBacklinksCollapsed] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return characters;
    return characters.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        (c.properties.papel || '').toLowerCase().includes(q)
    );
  }, [characters, query]);

  const active = useMemo(
    () => characters.find((c) => c.id === selectedId) || filtered[0] || null,
    [characters, selectedId, filtered]
  );

  const characterBacklinks = useMemo<BacklinkMatch[]>(() => {
    if (!active) return [];
    const base = findBacklinksForTarget(notes, active.title, active.id, crossLinks);
    const seen = new Set(base.map((m) => m.noteId));
    const extras: BacklinkMatch[] = [];
    for (const link of crossLinks) {
      const otherId =
        link.toId === active.id ? link.fromId : link.fromId === active.id ? link.toId : null;
      if (!otherId || seen.has(otherId)) continue;
      const otherNote = notes.find((n) => n.id === otherId);
      if (otherNote) {
        extras.push({
          noteId: otherNote.id,
          noteTitle: otherNote.title,
          noteType: otherNote.type,
          snippet: link.relation || 'Conexão intermodular',
          matchKind: 'crosslink',
        });
        seen.add(otherId);
      }
    }
    return [...base, ...extras];
  }, [active, notes, crossLinks]);

  const linkedAvatar = useMemo(() => {
    if (!active) return null;
    return (
      avatars.find((a) => active.avatarId && a.id === active.avatarId) ||
      avatars.find((a) => a.linkedNoteId === active.id) ||
      null
    );
  }, [active, avatars]);

  const topics = useMemo<CharacterTopic[]>(() => {
    if (!active) return [];
    if (Array.isArray(active.characterTopics) && active.characterTopics.length > 0) {
      return active.characterTopics;
    }
    const base = createDefaultCharacterTopics();
    if (active.blocks.length > 0) {
      const legacyText = active.blocks.map((b) => b.content).filter(Boolean).join('\n');
      if (legacyText) base[3].content = legacyText;
    }
    return base;
  }, [active]);

  const updateTopics = (next: CharacterTopic[]) => {
    if (!active) return;
    onUpdateNote(active.id, { characterTopics: next });
  };

  const toggleTopic = (topicId: string) => {
    updateTopics(topics.map((t) => (t.id === topicId ? { ...t, collapsed: !t.collapsed } : t)));
  };

  const patchTopic = (topicId: string, patch: Partial<CharacterTopic>) => {
    updateTopics(topics.map((t) => (t.id === topicId ? { ...t, ...patch } : t)));
  };

  const addTopic = () => {
    const color = TOPIC_COLORS[topics.length % TOPIC_COLORS.length];
    updateTopics([
      ...topics,
      {
        id: generateId('ctop'),
        title: 'Novo tópico',
        color,
        collapsed: false,
        content: '',
        fields: [],
      },
    ]);
  };

  const removeTopic = (topicId: string) => {
    updateTopics(topics.filter((t) => t.id !== topicId));
  };

  const addField = (topicId: string) => {
    updateTopics(
      topics.map((t) =>
        t.id === topicId
          ? {
              ...t,
              fields: [...(t.fields || []), { id: generateId('cf'), label: 'Atributo', value: '' }],
            }
          : t
      )
    );
  };

  const handleUploadAvatarPhoto = (file: File) => {
    if (!active) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateNote(active.id, {
          customAvatarUrl: reader.result,
          coverImage: reader.result,
        });
        onNotify('Avatar atualizado.');
      }
    };
    reader.readAsDataURL(file);
  };

  // Full inline Avatar Studio mode when editing the character's visual portrait / full body
  if (studioOpen && active) {
    return (
      <div className="h-full min-h-0 flex flex-col">
        <CharacterStudioView
          universeId={universeId}
          avatars={avatars}
          characterNotes={characters}
          initialLinkedNoteId={active.id}
          initialAvatarId={linkedAvatar?.id}
          initialCharacterName={active.title}
          onSaveAvatar={(av, isNew) => {
            onSaveAvatar({ ...av, linkedNoteId: active.id }, isNew);
            if (av.previewDataUrl) {
              onUpdateNote(active.id, {
                avatarId: av.id,
                coverImage: av.previewDataUrl,
                customAvatarUrl: undefined,
              });
            }
          }}
          onDeleteAvatar={onDeleteAvatar}
          onApplyToCharacterNote={(noteId, previewDataUrl, avId) => {
            onApplyAvatarToNote(noteId, previewDataUrl, avId);
            if (avId) {
              onUpdateNote(noteId, { avatarId: avId, customAvatarUrl: undefined });
            }
          }}
          onCloseStudio={() => setStudioOpen(false)}
          onNotify={onNotify}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 bg-[var(--cg-bg)]">
      <input
        ref={uploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadAvatarPhoto(f);
          e.target.value = '';
        }}
      />

      {/* Left character roster */}
      <aside className="w-64 shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-sidebar)] flex flex-col min-h-0">
        <div className="p-3 border-b border-[var(--cg-border)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--cg-ink)]">
              Personagens ({characters.length})
            </span>
            <button
              type="button"
              onClick={() => {
                const created = onCreateCharacter();
                onUpdateNote(created.id, { characterTopics: createDefaultCharacterTopics() });
                setSelectedId(created.id);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)]"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Nova ficha</span>
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--cg-ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar personagem..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filtered.map((ch) => {
            const sel = active?.id === ch.id;
            const av =
              avatars.find((a) => ch.avatarId && a.id === ch.avatarId) ||
              avatars.find((a) => a.linkedNoteId === ch.id);
            const thumb = ch.customAvatarUrl || ch.coverImage || av?.previewDataUrl;

            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedId(ch.id)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors border ${
                  sel
                    ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/40 text-[var(--cg-ink)]'
                    : 'border-transparent text-[var(--cg-ink-muted)] hover:bg-white/[0.04] hover:text-[var(--cg-ink)]'
                }`}
              >
                <div className="w-8 h-8 rounded-lg overflow-hidden bg-[var(--cg-surface)] border border-[var(--cg-border)] shrink-0 flex items-center justify-center">
                  {thumb ? (
                    <img src={thumb} alt={ch.title} className="w-full h-full object-cover object-top" />
                  ) : (
                    <User className="w-4 h-4 opacity-50" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium truncate">{ch.title || 'Sem nome'}</div>
                  <div className="text-[10px] opacity-65 truncate">
                    {ch.properties.papel || ch.summary || 'Ficha de personagem'}
                  </div>
                </div>
              </button>
            );
          })}

          {characters.length === 0 && (
            <div className="px-3 py-8 text-center text-xs text-[var(--cg-ink-muted)] space-y-2">
              <p>Crie fichas de personagens com tópicos encolhíveis e avatar personalizado.</p>
              <button
                type="button"
                onClick={() => {
                  const created = onCreateCharacter();
                  onUpdateNote(created.id, { characterTopics: createDefaultCharacterTopics() });
                  setSelectedId(created.id);
                }}
                className="px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white text-xs font-medium"
              >
                Criar primeiro personagem
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Playful Obsidian-style Character Sheet */}
      <div className="flex-1 min-w-0 overflow-y-auto p-6 sm:p-8">
        {active ? (
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Character Header Card: Avatar (Studio or Upload) + Identity */}
            <div className="flex flex-col sm:flex-row gap-6 p-5 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)]">
              {/* Avatar / Full Body display */}
              <div className="flex flex-col items-center gap-2.5 shrink-0">
                <div
                  className={`${
                    linkedAvatar?.config.fullBody && !active.customAvatarUrl
                      ? 'w-36 aspect-[4/7]'
                      : 'w-40 aspect-square'
                  } rounded-xl overflow-hidden bg-[var(--cg-bg)] border border-[var(--cg-border)] flex items-center justify-center`}
                >
                  {active.customAvatarUrl ? (
                    <img
                      src={active.customAvatarUrl}
                      alt={active.title}
                      className="w-full h-full object-cover"
                    />
                  ) : linkedAvatar ? (
                    <AvatarSvg
                      config={linkedAvatar.config}
                      name={active.title}
                      className="w-full h-full"
                    />
                  ) : active.coverImage ? (
                    <img
                      src={active.coverImage}
                      alt={active.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-[var(--cg-ink-muted)] opacity-55">
                      <User className="w-10 h-10" />
                      <span className="text-[10px]">Sem avatar</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 w-full">
                  <button
                    type="button"
                    onClick={() => setStudioOpen(true)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-[11px] font-medium whitespace-nowrap"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{linkedAvatar ? 'Editar estúdio' : 'Criar avatar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => uploadRef.current?.click()}
                    title="Fazer upload de foto própria"
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-white text-[11px]"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Upload</span>
                  </button>
                </div>
              </div>

              {/* Core header inputs */}
              <div className="flex-1 min-w-0 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <input
                    type="text"
                    value={active.title}
                    onChange={(e) => onUpdateNote(active.id, { title: e.target.value })}
                    placeholder="Nome do personagem..."
                    className="w-full bg-transparent text-2xl font-bold text-[var(--cg-ink)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteNote(active.id);
                      setSelectedId('');
                    }}
                    title="Excluir ficha"
                    className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-rose-400 hover:bg-white/[0.04]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={active.properties.papel || ''}
                    onChange={(e) =>
                      onUpdateNote(active.id, {
                        properties: { ...active.properties, papel: e.target.value },
                      })
                    }
                    placeholder="Papel / Título (ex: Protagonista, Guardiã)"
                    className="px-3 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                  />
                  <input
                    type="text"
                    value={active.properties.linhagem || ''}
                    onChange={(e) =>
                      onUpdateNote(active.id, {
                        properties: { ...active.properties, linhagem: e.target.value },
                      })
                    }
                    placeholder="Origem / Facção / Linhagem"
                    className="px-3 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                  />
                </div>

                <textarea
                  rows={3}
                  value={active.summary}
                  onChange={(e) => onUpdateNote(active.id, { summary: e.target.value })}
                  placeholder="Frase marcante ou resumo rápido do personagem..."
                  className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-none"
                />

                <div className="flex items-center gap-2 text-[11px] text-[var(--cg-ink-muted)]">
                  <button
                    type="button"
                    onClick={() =>
                      updateTopics(topics.map((t) => ({ ...t, collapsed: false })))
                    }
                    className="hover:text-[var(--cg-ink)] underline-offset-2 hover:underline"
                  >
                    Expandir todos os tópicos
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateTopics(topics.map((t) => ({ ...t, collapsed: true })))
                    }
                    className="hover:text-[var(--cg-ink)] underline-offset-2 hover:underline"
                  >
                    Encolher todos
                  </button>
                </div>
              </div>
            </div>

            {/* Obsidian-style collapsible topics */}
            <div className="space-y-3">
              {topics.map((topic) => {
                const collapsed = Boolean(topic.collapsed);
                return (
                  <div
                    key={topic.id}
                    className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden"
                    style={{ borderLeftWidth: '3px', borderLeftColor: topic.color || '#3B82F6' }}
                  >
                    <div className="flex items-center gap-2 px-3.5 py-2.5 bg-white/[0.015]">
                      <button
                        type="button"
                        onClick={() => toggleTopic(topic.id)}
                        aria-expanded={!collapsed}
                        className="p-0.5 text-[var(--cg-ink-muted)] hover:text-white"
                      >
                        {collapsed ? (
                          <ChevronRight className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      <input
                        type="text"
                        value={topic.title}
                        onChange={(e) => patchTopic(topic.id, { title: e.target.value })}
                        className="flex-1 bg-transparent text-sm font-semibold text-[var(--cg-ink)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const idx = TOPIC_COLORS.indexOf(topic.color || '#3B82F6');
                          patchTopic(topic.id, {
                            color: TOPIC_COLORS[(idx + 1) % TOPIC_COLORS.length],
                          });
                        }}
                        title="Trocar cor do tópico"
                        className="p-1 text-[var(--cg-ink-muted)] hover:text-white"
                      >
                        <Palette className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeTopic(topic.id)}
                        title="Remover tópico"
                        className="p-1 text-[var(--cg-ink-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {!collapsed && (
                      <div className="px-4 pb-4 pt-2 space-y-3 border-t border-[var(--cg-border)]/60">
                        {/* Structured playful key-value fields */}
                        {(topic.fields || []).length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(topic.fields || []).map((f) => (
                              <div
                                key={f.id}
                                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]"
                              >
                                <input
                                  type="text"
                                  value={f.label}
                                  onChange={(e) =>
                                    patchTopic(topic.id, {
                                      fields: (topic.fields || []).map((it) =>
                                        it.id === f.id ? { ...it, label: e.target.value } : it
                                      ),
                                    })
                                  }
                                  className="w-28 shrink-0 bg-transparent text-[11px] font-medium text-[var(--cg-ink-muted)] focus:outline-none"
                                />
                                <span className="text-white/20">:</span>
                                <input
                                  type="text"
                                  value={f.value}
                                  onChange={(e) =>
                                    patchTopic(topic.id, {
                                      fields: (topic.fields || []).map((it) =>
                                        it.id === f.id ? { ...it, value: e.target.value } : it
                                      ),
                                    })
                                  }
                                  placeholder="Preencher..."
                                  className="flex-1 min-w-0 bg-transparent text-xs text-[var(--cg-ink)] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    patchTopic(topic.id, {
                                      fields: (topic.fields || []).filter((it) => it.id !== f.id),
                                    })
                                  }
                                  className="text-[var(--cg-ink-muted)] hover:text-rose-400 opacity-60 hover:opacity-100"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <textarea
                          rows={3}
                          value={topic.content}
                          onChange={(e) => patchTopic(topic.id, { content: e.target.value })}
                          placeholder={`Escreva sobre ${topic.title.toLowerCase()}...`}
                          className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-y"
                        />

                        <button
                          type="button"
                          onClick={() => addField(topic.id)}
                          className="inline-flex items-center gap-1 text-[11px] text-[var(--cg-accent-text)] hover:underline"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Adicionar campo rápido</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={addTopic}
                className="w-full py-2.5 rounded-xl border border-dashed border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar novo tópico encolhível</span>
              </button>
            </div>

            {/* Collapsible Backlinks (Menções Recebidas) Footer Panel */}
            <section
              aria-label="Backlinks (Menções Recebidas)"
              className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden"
              style={{ borderLeftWidth: '3px', borderLeftColor: '#14B8A6' }}
            >
              <button
                type="button"
                onClick={() => setBacklinksCollapsed((c) => !c)}
                aria-expanded={!backlinksCollapsed}
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white/[0.015] hover:bg-white/[0.03] transition-colors text-left"
              >
                <span className="inline-flex items-center gap-2">
                  {backlinksCollapsed ? (
                    <ChevronRight className="w-4 h-4 text-[var(--cg-ink-muted)]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--cg-ink-muted)]" />
                  )}
                  <Link2 className="w-3.5 h-3.5 text-teal-400" />
                  <span className="text-sm font-semibold text-[var(--cg-ink)]">
                    Backlinks (Menções Recebidas)
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[10px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                    {characterBacklinks.length}
                  </span>
                </span>
                <span className="text-[11px] text-[var(--cg-ink-muted)]">
                  {backlinksCollapsed ? 'Expandir' : 'Recolher'}
                </span>
              </button>

              {!backlinksCollapsed && (
                <div className="px-4 py-3 border-t border-[var(--cg-border)]/60">
                  {characterBacklinks.length === 0 ? (
                    <p className="text-xs text-[var(--cg-ink-muted)]">
                      Nenhuma nota menciona{' '}
                      <span className="font-mono text-[var(--cg-ink)]">
                        [[{active.title || 'Sem nome'}]]
                      </span>{' '}
                      ainda. Use <span className="font-mono">[[{active.title || 'Nome'}]]</span> em
                      qualquer documento para conectar automaticamente.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {characterBacklinks.map((match) => (
                        <button
                          key={`${match.noteId}_${match.matchKind}`}
                          type="button"
                          onClick={() => onSelectNote?.(match.noteId)}
                          className="group text-left p-3 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] hover:border-teal-500/60 transition-colors space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--cg-ink)] group-hover:text-teal-300 truncate">
                              {match.noteTitle || 'Sem título'}
                            </span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase bg-[var(--cg-surface)] text-[var(--cg-ink-muted)]">
                                {match.matchKind === 'wikilink'
                                  ? '[[Link]]'
                                  : match.matchKind === 'crosslink'
                                  ? 'Módulo'
                                  : 'Menção'}
                              </span>
                              <ArrowUpRight className="w-3 h-3 text-[var(--cg-ink-muted)] group-hover:text-teal-300" />
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--cg-ink-muted)] line-clamp-2 leading-relaxed">
                            {match.snippet}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
            <User className="w-10 h-10 text-[var(--cg-ink-muted)] opacity-35" />
            <div className="text-sm font-medium text-[var(--cg-ink)]">Personagens do Universo</div>
            <p className="text-xs text-[var(--cg-ink-muted)] max-w-sm">
              Crie fichas com tópicos encolhíveis estilo Obsidian, faça upload de retratos ou monte o rosto e o corpo inteiro no estúdio.
            </p>
            <button
              type="button"
              onClick={() => {
                const created = onCreateCharacter();
                onUpdateNote(created.id, { characterTopics: createDefaultCharacterTopics() });
                setSelectedId(created.id);
              }}
              className="px-4 py-2 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium"
            >
              Criar primeira ficha
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
