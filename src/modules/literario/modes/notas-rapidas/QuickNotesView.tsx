import { useMemo, useState } from 'react';
import { Pin, Plus, Search, StickyNote, Trash2, X } from 'lucide-react';
import type { ArtModuleId, QuickNoteItem } from '../../../../core/types/vault';

interface QuickNotesViewProps {
  notes: QuickNoteItem[];
  onAddNote: (text: string, options?: { moduleTag?: ArtModuleId; color?: string }) => void;
  onUpdateNote: (id: string, patch: Partial<Pick<QuickNoteItem, 'text' | 'moduleTag' | 'color' | 'pinned'>>) => void;
  onDeleteNote: (id: string) => void;
}

const NOTE_COLORS = [
  { id: '#F59E0B', label: 'Âmbar' },
  { id: '#38BDF8', label: 'Céu' },
  { id: '#A855F7', label: 'Roxo' },
  { id: '#34D399', label: 'Esmeralda' },
  { id: '#EC4899', label: 'Rosa' },
  { id: '#94A3B8', label: 'Ardósia' },
];

export function QuickNotesView({
  notes,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}: QuickNotesViewProps) {
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [draftColor, setDraftColor] = useState(NOTE_COLORS[0].id);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...notes]
      .filter((n) => (!q ? true : (n.text || '').toLowerCase().includes(q)))
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
  }, [notes, query]);

  const handleCreate = () => {
    const text = draft.trim();
    if (!text) return;
    onAddNote(text, { moduleTag: 'literario', color: draftColor });
    setDraft('');
  };

  const handleQuickAdd = () => {
    const text = draft.trim() || 'Nova nota rápida';
    onAddNote(text, { moduleTag: 'literario', color: draftColor });
    if (draft.trim()) setDraft('');
  };

  return (
    <div className="h-full flex flex-col min-h-0 overflow-hidden bg-transparent">
      {/* Header */}
      <div className="px-4 sm:px-6 py-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <StickyNote className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <h1 className="text-sm font-semibold text-[var(--cg-ink)]">Notas Rápidas</h1>
          <span className="text-xs font-mono tabular-nums text-[var(--cg-ink-muted)]">
            {notes.length}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-md justify-end">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--cg-ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar notas rápidas..."
              aria-label="Filtrar notas rápidas"
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[#F59E0B]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleQuickAdd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F59E0B] text-zinc-950 text-xs font-semibold hover:brightness-105 transition cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova nota</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Quick Capture Composer */}
          <div
            className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 space-y-3 shadow-sm"
            style={{ borderTopWidth: 3, borderTopColor: draftColor }}
          >
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && draft.trim()) {
                  e.preventDefault();
                  handleCreate();
                }
              }}
              placeholder="Anote uma ideia, trecho, diálogo ou lembrete rápido... (Ctrl+Enter para salvar)"
              aria-label="Nova nota rápida"
              className="w-full bg-transparent text-sm text-[var(--cg-ink)] placeholder:text-[var(--cg-ink-muted)] focus:outline-none resize-none leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--cg-border)]/70">
              <div className="flex items-center gap-1.5">
                {NOTE_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDraftColor(c.id)}
                    title={c.label}
                    aria-label={`Cor ${c.label}`}
                    className={`w-4 h-4 rounded-full border-2 transition-transform cursor-pointer ${
                      draftColor === c.id
                        ? 'border-white scale-115'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.id }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={handleCreate}
                disabled={!draft.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F59E0B] text-zinc-950 text-xs font-semibold hover:brightness-105 disabled:opacity-40 disabled:pointer-events-none transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar</span>
              </button>
            </div>
          </div>

          {/* Notes Grid */}
          {filteredNotes.length === 0 ? (
            <div className="py-16 text-center space-y-2 border border-dashed border-[var(--cg-border)] rounded-2xl bg-[var(--cg-surface)]/40">
              <StickyNote className="w-7 h-7 text-[#F59E0B]/70 mx-auto" />
              <p className="text-sm font-medium text-[var(--cg-ink)]">
                {query ? 'Nenhuma nota encontrada' : 'Nenhuma nota rápida ainda'}
              </p>
              <p className="text-xs text-[var(--cg-ink-muted)]">
                Use o campo acima para registrar ideias soltas, frases ou rascunhos imediatos.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredNotes.map((note) => {
                const accent = note.color || '#F59E0B';
                return (
                  <article
                    key={note.id}
                    className="group rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-col overflow-hidden transition-all hover:border-white/20 shadow-sm"
                    style={{ borderTopWidth: 3, borderTopColor: accent }}
                  >
                    <div className="px-3.5 py-2 border-b border-[var(--cg-border)]/60 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {NOTE_COLORS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => onUpdateNote(note.id, { color: c.id })}
                            title={c.label}
                            aria-label={`Mudar cor para ${c.label}`}
                            className={`w-3 h-3 rounded-full transition-transform cursor-pointer ${
                              accent === c.id
                                ? 'ring-1 ring-white scale-110'
                                : 'opacity-40 hover:opacity-90'
                            }`}
                            style={{ backgroundColor: c.id }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onUpdateNote(note.id, { pinned: !note.pinned })}
                          aria-label={note.pinned ? 'Desafixar nota' : 'Fixar nota'}
                          title={note.pinned ? 'Desafixar' : 'Fixar no topo'}
                          className={`p-1 rounded-md transition-colors cursor-pointer ${
                            note.pinned
                              ? 'text-[#F59E0B] bg-[#F59E0B]/15'
                              : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          aria-label="Excluir nota rápida"
                          title="Excluir nota"
                          className="p-1 rounded-md text-[var(--cg-ink-muted)] hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={5}
                      value={note.text}
                      onChange={(e) => onUpdateNote(note.id, { text: e.target.value })}
                      placeholder="Escreva sua nota..."
                      aria-label="Conteúdo da nota rápida"
                      className="w-full flex-1 p-3.5 bg-transparent text-xs sm:text-sm text-[var(--cg-ink)] placeholder:text-[var(--cg-ink-muted)] focus:outline-none resize-y leading-relaxed"
                    />
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
