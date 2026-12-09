import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Edit3,
  FileOutput,
  Pin,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  ActiveSection,
  AppSettings,
  EntityType,
  GenealogyTree,
  StandaloneTask,
  TimelineEvent,
  Universe,
  VaultNote,
  WorldMap,
} from '../types/vault';
import { ENTITY_TYPE_LABELS, STATUS_LABELS } from '../types/vault';
import {
  getEntitySingular,
  getStatusLabel,
} from '../data/settingsDefaults';
import {
  auditVault,
  countNoteWords,
  extractInlineTasks,
  formatShortDatePt,
} from '../utils/vaultLogic';
import { useContextMenu } from './ContextMenu';

interface InicioViewProps {
  universe: Universe;
  notes: VaultNote[];
  events: TimelineEvent[];
  maps: WorldMap[];
  locationsCount?: number;
  trees: GenealogyTree[];
  standaloneTasks: StandaloneTask[];
  inboxItems: Array<{ id: string; text: string; createdAt: string }>;
  settings?: AppSettings;
  onUpdateUniverse: (patch: Partial<Universe>) => void;
  onSelectNote: (noteId: string) => void;
  onOpenNewNote: (type?: EntityType) => void;
  onNavigate: (section: ActiveSection) => void;
  onAddInbox: (text: string) => void;
  onPromoteInbox: (id: string) => void;
  onDeleteInbox: (id: string) => void;
  onToggleNoteTask: (noteId: string, blockId: string) => void;
  onToggleStandaloneTask: (taskId: string) => void;
  onTogglePinNote?: (noteId: string) => void;
  onDuplicateNote?: (noteId: string) => void;
  onDeleteNote?: (noteId: string) => void;
}

export function InicioView({
  universe,
  notes,
  events,
  maps,
  locationsCount = 0,
  trees,
  standaloneTasks,
  inboxItems,
  settings,
  onUpdateUniverse,
  onSelectNote,
  onOpenNewNote,
  onNavigate,
  onAddInbox,
  onPromoteInbox,
  onDeleteInbox,
  onToggleNoteTask,
  onToggleStandaloneTask,
  onTogglePinNote,
  onDuplicateNote,
  onDeleteNote,
}: InicioViewProps) {
  const { openMenu } = useContextMenu();
  const [editingMeta, setEditingMeta] = useState(false);
  const [draftName, setDraftName] = useState(universe.name);
  const [draftTagline, setDraftTagline] = useState(universe.tagline);
  const [draftDesc, setDraftDesc] = useState(universe.description);
  const [draftGenre, setDraftGenre] = useState(universe.genre);
  const [inboxDraft, setInboxDraft] = useState('');

  const audit = auditVault(notes);
  const totalMembers = trees.reduce((acc, t) => acc + t.members.length, 0);

  const pinnedNotes = notes.filter((n) => n.pinned);
  const recentNotes = notes
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 8);

  const inlineOpenTasks = extractInlineTasks(notes)
    .filter((t) => !t.checked)
    .slice(0, 5);
  const openStandalone = standaloneTasks.filter((t) => !t.checked).slice(0, 4);
  const openTasksCount = inlineOpenTasks.length + openStandalone.length;

  const handleSaveMeta = (e: FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    onUpdateUniverse({
      name: draftName.trim(),
      tagline: draftTagline.trim(),
      description: draftDesc.trim(),
      genre: draftGenre.trim(),
    });
    setEditingMeta(false);
  };

  const handleAddInbox = (e: FormEvent) => {
    e.preventDefault();
    if (!inboxDraft.trim()) return;
    onAddInbox(inboxDraft.trim());
    setInboxDraft('');
  };

  const entityLabel = (t: EntityType) =>
    settings ? getEntitySingular(settings, t) : ENTITY_TYPE_LABELS[t];
  const statusLabel = (s: VaultNote['properties']['status']) =>
    settings ? getStatusLabel(settings, s) : STATUS_LABELS[s];

  const openNoteMenu = (e: React.MouseEvent, note: VaultNote) => {
    openMenu(
      e,
      [
        {
          id: `home_open_${note.id}`,
          label: 'Abrir nota',
          icon: <ArrowUpRight className="w-3.5 h-3.5" />,
          onSelect: () => onSelectNote(note.id),
        },
        ...(onTogglePinNote
          ? [
              {
                id: `home_pin_${note.id}`,
                label: note.pinned ? 'Desafixar do Início' : 'Fixar no Início',
                icon: <Pin className="w-3.5 h-3.5" />,
                active: Boolean(note.pinned),
                onSelect: () => onTogglePinNote(note.id),
              },
            ]
          : []),
        ...(onDuplicateNote
          ? [
              {
                id: `home_dup_${note.id}`,
                label: 'Duplicar nota',
                icon: <Copy className="w-3.5 h-3.5" />,
                onSelect: () => onDuplicateNote(note.id),
              },
            ]
          : []),
        ...(onDeleteNote
          ? [
              { type: 'divider' as const, id: `home_div_${note.id}` },
              {
                id: `home_del_${note.id}`,
                label: 'Excluir nota',
                icon: <Trash2 className="w-3.5 h-3.5" />,
                danger: true,
                onSelect: () => onDeleteNote(note.id),
              },
            ]
          : []),
      ],
      note.title
    );
  };

  const showTagline = settings?.home.showTagline !== false;
  const showStats = settings?.home.showStats !== false;
  const showPinned = settings?.home.showPinned !== false;
  const showRecent = settings?.home.showRecent !== false;
  const showInbox = settings?.home.showInbox !== false;
  const showTasks = settings?.home.showTasks !== false;

  // Quiet inline metadata pieces (unboxed typography, zero pill clutter)
  const metaParts: string[] = [];
  if (universe.genre) metaParts.push(universe.genre);
  if (universe.calendarName) metaParts.push(universe.calendarName);
  if (showStats) {
    metaParts.push(`${audit.totalNotes} ${audit.totalNotes === 1 ? 'nota' : 'notas'}`);
    metaParts.push(`${audit.totalWords.toLocaleString('pt-BR')} palavras`);
    if (events.length > 0) {
      metaParts.push(`${events.length} ${events.length === 1 ? 'marco' : 'marcos'}`);
    }
    if (maps.length > 0) {
      metaParts.push(`${maps.length} ${maps.length === 1 ? 'mapa' : 'mapas'}`);
    }
    if (locationsCount > 0) {
      metaParts.push(`${locationsCount} ${locationsCount === 1 ? 'local' : 'locais'}`);
    }
    if (totalMembers > 0) {
      metaParts.push(`${totalMembers} na genealogia`);
    }
  }

  return (
    <div className="h-full overflow-y-auto bg-[var(--cg-bg)]">
      <div className="max-w-[1040px] mx-auto px-6 md:px-12 py-10 md:py-14 space-y-12">
        {/* Clean Editorial Header */}
        <section className="pb-8 border-b border-[var(--cg-border)]">
          {!editingMeta ? (
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                {metaParts.length > 0 && (
                  <p className="text-xs text-[var(--cg-ink-muted)] flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                    {metaParts.map((part, idx) => (
                      <span key={`${part}-${idx}`} className="inline-flex items-center gap-2">
                        {idx > 0 && (
                          <span aria-hidden="true" className="opacity-45">
                            ·
                          </span>
                        )}
                        <span>{part}</span>
                      </span>
                    ))}
                  </p>
                )}

                <h1 className="font-editorial text-3xl md:text-[2.75rem] leading-[1.1] font-semibold tracking-tight text-[var(--cg-ink)] text-balance">
                  {universe.name}
                </h1>

                {showTagline && (universe.tagline || universe.description) && (
                  <div className="space-y-1.5 pt-0.5">
                    {universe.tagline && (
                      <p className="text-base text-[var(--cg-ink)]/85 leading-relaxed">
                        {universe.tagline}
                      </p>
                    )}
                    {universe.description && (
                      <p className="text-sm text-[var(--cg-ink-muted)] leading-relaxed">
                        {universe.description}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(universe.name);
                    setDraftTagline(universe.tagline);
                    setDraftDesc(universe.description);
                    setDraftGenre(universe.genre);
                    setEditingMeta(true);
                  }}
                  title="Editar informações do universo"
                  aria-label="Editar universo"
                  className="h-9 w-9 inline-flex items-center justify-center text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-lg hover:bg-[var(--cg-surface-soft)] transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenNewNote()}
                  className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nova nota
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSaveMeta}
              className="p-5 bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-xl space-y-3"
            >
              <div className="grid md:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-u-name"
                    className="block text-xs font-medium mb-1 text-[var(--cg-ink-muted)]"
                  >
                    Nome do universo
                  </label>
                  <input
                    id="edit-u-name"
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-u-genre"
                    className="block text-xs font-medium mb-1 text-[var(--cg-ink-muted)]"
                  >
                    Gênero
                  </label>
                  <input
                    id="edit-u-genre"
                    type="text"
                    value={draftGenre}
                    onChange={(e) => setDraftGenre(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="edit-u-tag"
                  className="block text-xs font-medium mb-1 text-[var(--cg-ink-muted)]"
                >
                  Premissa
                </label>
                <input
                  id="edit-u-tag"
                  type="text"
                  value={draftTagline}
                  onChange={(e) => setDraftTagline(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-u-desc"
                  className="block text-xs font-medium mb-1 text-[var(--cg-ink-muted)]"
                >
                  Sinopse
                </label>
                <textarea
                  id="edit-u-desc"
                  rows={2}
                  value={draftDesc}
                  onChange={(e) => setDraftDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingMeta(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-medium text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] rounded-lg"
                >
                  Salvar
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Pinned Key Works (only rendered when pinned notes exist) */}
        {showPinned && pinnedNotes.length > 0 && (
          <section className="space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[var(--cg-ink)]">Fixadas</h2>
              <button
                type="button"
                onClick={() => onNavigate('documentos')}
                className="inline-flex items-center gap-1 text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition-colors"
              >
                <span>Ver documentos</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              {pinnedNotes.slice(0, 3).map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onSelectNote(note.id)}
                  onContextMenu={(e) => openNoteMenu(e, note)}
                  className="group text-left p-5 bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-xl hover:border-[var(--cg-accent)]/60 transition-colors flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="text-xs text-[var(--cg-ink-muted)]">
                      {entityLabel(note.type)}
                      <span className="mx-1.5 opacity-50" aria-hidden="true">
                        ·
                      </span>
                      {statusLabel(note.properties.status)}
                    </div>
                    <h3 className="font-editorial text-lg font-semibold text-[var(--cg-ink)] group-hover:text-[var(--cg-accent-text)] transition-colors">
                      {note.title}
                    </h3>
                    {note.summary && (
                      <p className="text-xs text-[var(--cg-ink-muted)] line-clamp-2 leading-relaxed">
                        {note.summary}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs text-[var(--cg-ink-muted)] pt-2.5 border-t border-[var(--cg-border)]">
                    <span className="font-mono tabular-nums">{countNoteWords(note)} palavras</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-50 group-hover:opacity-100" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Calm 2-Column Editorial Split */}
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          {/* Primary Column (8 cols): Recent Notes */}
          {showRecent && (
            <section className={`${showInbox || showTasks ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-3.5`}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--cg-ink)]">Notas recentes</h2>
                {notes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('documentos')}
                    className="inline-flex items-center gap-1 text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition-colors"
                  >
                    <span>Abrir documentos</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {recentNotes.length === 0 ? (
                <div className="py-12 border-t border-[var(--cg-border)] space-y-3">
                  <p className="text-sm text-[var(--cg-ink-muted)]">
                    Seu universo ainda está em branco. Comece escrevendo uma nota ou ficha.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenNewNote()}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--cg-accent-text)] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Criar primeira nota
                  </button>
                </div>
              ) : (
                <div className="border-t border-[var(--cg-border)] divide-y divide-[var(--cg-border)]">
                  {recentNotes.map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => onSelectNote(note.id)}
                      onContextMenu={(e) => openNoteMenu(e, note)}
                      className="group w-full py-3.5 px-2 -mx-2 text-left flex items-center justify-between gap-4 rounded-lg hover:bg-[var(--cg-surface)] transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-medium text-[var(--cg-ink)] group-hover:text-[var(--cg-accent-text)] truncate transition-colors flex items-center gap-1.5">
                          <span className="truncate">{note.title}</span>
                          {note.pinned && (
                            <Pin className="w-3 h-3 shrink-0 text-[var(--cg-ink-muted)] opacity-60" />
                          )}
                        </div>
                        <div className="text-xs text-[var(--cg-ink-muted)] truncate">
                          {entityLabel(note.type)}
                          <span className="mx-1.5 opacity-50" aria-hidden="true">
                            ·
                          </span>
                          {statusLabel(note.properties.status)}
                          {note.properties.era && (
                            <>
                              <span className="mx-1.5 opacity-50" aria-hidden="true">
                                ·
                              </span>
                              {note.properties.era}
                            </>
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-[var(--cg-ink-muted)] opacity-75 shrink-0">
                        {formatShortDatePt(note.updatedAt)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Quiet Side Rail (4 cols): Quick Ideas + Open Tasks */}
          {(showInbox || showTasks) && (
            <aside className={`${showRecent ? 'lg:col-span-4' : 'lg:col-span-12'} space-y-9`}>
              {showInbox && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[var(--cg-ink)]">Ideias rápidas</h2>
                    {inboxItems.length > 0 && (
                      <span className="text-xs font-mono tabular-nums text-[var(--cg-ink-muted)]">
                        {inboxItems.length}
                      </span>
                    )}
                  </div>
                  <form onSubmit={handleAddInbox} className="flex gap-1.5">
                    <input
                      type="text"
                      value={inboxDraft}
                      onChange={(e) => setInboxDraft(e.target.value)}
                      placeholder="Anotar uma ideia..."
                      aria-label="Anotar ideia rápida"
                      className="flex-1 h-9 px-3 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] placeholder-[var(--cg-ink-muted)]/70 focus:border-[var(--cg-accent)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!inboxDraft.trim()}
                      title="Guardar ideia"
                      aria-label="Guardar ideia"
                      className="h-9 w-9 inline-flex items-center justify-center text-[var(--cg-ink)] bg-[var(--cg-surface)] border border-[var(--cg-border)] hover:bg-[var(--cg-surface-soft)] disabled:opacity-40 rounded-lg shrink-0 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </form>

                  {inboxItems.length > 0 && (
                    <div className="divide-y divide-[var(--cg-border)] border-t border-[var(--cg-border)]">
                      {inboxItems.map((item) => (
                        <div
                          key={item.id}
                          onContextMenu={(e) =>
                            openMenu(
                              e,
                              [
                                {
                                  id: `inb_prom_${item.id}`,
                                  label: 'Transformar em nota',
                                  icon: <FileOutput className="w-3.5 h-3.5" />,
                                  onSelect: () => onPromoteInbox(item.id),
                                },
                                { type: 'divider', id: `inb_div_${item.id}` },
                                {
                                  id: `inb_del_${item.id}`,
                                  label: 'Remover',
                                  icon: <Trash2 className="w-3.5 h-3.5" />,
                                  danger: true,
                                  onSelect: () => onDeleteInbox(item.id),
                                },
                              ],
                              'Ideia rápida'
                            )
                          }
                          className="py-2.5 space-y-1.5"
                        >
                          <p className="text-xs text-[var(--cg-ink)] leading-relaxed">{item.text}</p>
                          <div className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
                            <span className="tabular-nums">{formatShortDatePt(item.createdAt)}</span>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => onPromoteInbox(item.id)}
                                className="text-[var(--cg-accent-text)] hover:underline"
                              >
                                Virar nota
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteInbox(item.id)}
                                aria-label="Remover ideia"
                                className="hover:text-rose-400 transition-colors"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {showTasks && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[var(--cg-ink)]">Pendências</h2>
                  </div>

                  {openTasksCount === 0 ? (
                    <p className="text-xs text-[var(--cg-ink-muted)] pt-2 border-t border-[var(--cg-border)]">
                      Nenhuma pendência aberta.
                    </p>
                  ) : (
                    <div className="border-t border-[var(--cg-border)] divide-y divide-[var(--cg-border)]">
                      {openStandalone.map((t) => (
                        <div key={t.id} className="flex items-start gap-2.5 py-2.5">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={t.checked}
                            aria-label={`Concluir tarefa ${t.text}`}
                            onClick={() => onToggleStandaloneTask(t.id)}
                            className="mt-0.5 w-4 h-4 rounded border border-[var(--cg-border)] hover:border-[var(--cg-accent)] flex items-center justify-center shrink-0 transition-colors"
                          >
                            {t.checked && <Check className="w-3 h-3 text-[var(--cg-accent-text)]" />}
                          </button>
                          <span className="text-xs text-[var(--cg-ink)] leading-snug">
                            {t.text}
                          </span>
                        </div>
                      ))}
                      {inlineOpenTasks.map((t) => (
                        <div
                          key={`${t.noteId}_${t.blockId}`}
                          className="flex items-start gap-2.5 py-2.5"
                        >
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={t.checked}
                            aria-label={`Concluir tarefa ${t.text}`}
                            onClick={() => onToggleNoteTask(t.noteId, t.blockId)}
                            className="mt-0.5 w-4 h-4 rounded border border-[var(--cg-border)] hover:border-[var(--cg-accent)] flex items-center justify-center shrink-0 transition-colors"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs text-[var(--cg-ink)] leading-snug">
                              {t.text}
                            </div>
                            <button
                              type="button"
                              onClick={() => onSelectNote(t.noteId)}
                              className="text-[11px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-accent-text)] transition-colors"
                            >
                              {t.noteTitle}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {audit.brokenLinks.length > 0 && settings?.modules.grafo !== false && (
                    <button
                      type="button"
                      onClick={() => onNavigate('grafo')}
                      className="text-xs text-amber-400/90 hover:underline tabular-nums"
                    >
                      {audit.brokenLinks.length}{' '}
                      {audit.brokenLinks.length === 1 ? 'link pendente' : 'links pendentes'} →
                    </button>
                  )}
                </section>
              )}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
