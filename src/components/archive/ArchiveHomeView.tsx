import { ArrowRight, BookMarked, BookOpen, GitFork, Images, Library, Users } from 'lucide-react';
import type { ArchiveSection, GalleryWorkspaceData, LibraryWorkspaceData, Universe } from '../../types/vault';

interface ArchiveHomeViewProps {
  universe: Universe;
  libraryData: LibraryWorkspaceData;
  galleryData: GalleryWorkspaceData;
  onNavigate: (section: ArchiveSection) => void;
  onOpenBook: (bookId: string) => void;
}

export function ArchiveHomeView({
  universe,
  libraryData,
  galleryData,
  onNavigate,
  onOpenBook,
}: ArchiveHomeViewProps) {
  const shelvesCount = libraryData.shelves?.length || 0;
  const books = libraryData.books || [];
  const readingBooks = books.filter((b) => b.status === 'lendo').slice(0, 4);
  const finishedCount = books.filter((b) => b.status === 'lido').length;

  const galleriesCount = galleryData.galleries?.length || 0;
  const mediaCount = galleryData.items?.length || 0;
  const peopleCount = galleryData.people?.length || 0;
  const relationsCount = galleryData.relations?.length || 0;
  const recentPhotos = (galleryData.items || [])
    .filter((i) => i.kind === 'image' && i.thumbDataUrl)
    .slice(0, 6);

  return (
    <div className="h-full overflow-y-auto bg-[var(--cg-bg)] p-6 sm:p-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="space-y-1">
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--cg-ink)] tracking-tight">
            {universe.name}
          </h1>
          <p className="text-xs text-[var(--cg-ink-muted)]">
            {universe.tagline || 'Acervo unificado de Biblioteca e Museu.'}
          </p>
        </header>

        {/* Clean summary grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('arq_biblioteca')}
            className="p-4 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-left transition-colors"
          >
            <div className="flex items-center justify-between text-[var(--cg-ink-muted)]">
              <span className="text-xs">Livros</span>
              <BookMarked className="w-4 h-4 opacity-70" />
            </div>
            <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[var(--cg-ink)]">
              {books.length}
            </div>
            <div className="text-[11px] text-[var(--cg-ink-muted)] mt-0.5">
              {shelvesCount} {shelvesCount === 1 ? 'estante' : 'estantes'} · {finishedCount} lidos
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('arq_museu')}
            className="p-4 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-left transition-colors"
          >
            <div className="flex items-center justify-between text-[var(--cg-ink-muted)]">
              <span className="text-xs">Museu</span>
              <Images className="w-4 h-4 opacity-70" />
            </div>
            <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[var(--cg-ink)]">
              {mediaCount}
            </div>
            <div className="text-[11px] text-[var(--cg-ink-muted)] mt-0.5">
              {galleriesCount} {galleriesCount === 1 ? 'galeria' : 'galerias'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('arq_museu')}
            className="p-4 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-left transition-colors"
          >
            <div className="flex items-center justify-between text-[var(--cg-ink-muted)]">
              <span className="text-xs">Pessoas</span>
              <Users className="w-4 h-4 opacity-70" />
            </div>
            <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[var(--cg-ink)]">
              {peopleCount}
            </div>
            <div className="text-[11px] text-[var(--cg-ink-muted)] mt-0.5">
              Registradas no Museu
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('arq_museu')}
            className="p-4 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-left transition-colors"
          >
            <div className="flex items-center justify-between text-[var(--cg-ink-muted)]">
              <span className="text-xs">Árvore</span>
              <GitFork className="w-4 h-4 opacity-70" />
            </div>
            <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[var(--cg-ink)]">
              {relationsCount}
            </div>
            <div className="text-[11px] text-[var(--cg-ink-muted)] mt-0.5">
              Conexões familiares
            </div>
          </button>
        </div>

        {/* Two clean columns: Biblioteca + Museu */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="p-5 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Library className="w-4 h-4 text-[var(--cg-accent-text)]" />
                <h2 className="text-sm font-semibold text-[var(--cg-ink)]">Em leitura</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('arq_biblioteca')}
                className="inline-flex items-center gap-1 text-xs text-[var(--cg-accent-text)] hover:underline"
              >
                <span>Abrir Biblioteca</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {readingBooks.length > 0 ? (
              <div className="space-y-2">
                {readingBooks.map((book) => {
                  const pct =
                    book.totalUnits > 0
                      ? Math.min(100, Math.round((book.currentUnit / book.totalUnits) * 100))
                      : 0;
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => {
                        onNavigate('arq_biblioteca');
                        onOpenBook(book.id);
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-left"
                    >
                      <div
                        className="w-9 h-12 rounded flex items-center justify-center shrink-0 overflow-hidden"
                        style={{ backgroundColor: book.coverColor }}
                      >
                        {book.coverDataUrl ? (
                          <img src={book.coverDataUrl} alt={book.title} className="w-full h-full object-cover" />
                        ) : (
                          <BookOpen className="w-4 h-4 text-white/70" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-[var(--cg-ink)] truncate">
                          {book.title}
                        </div>
                        <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                          {book.author || book.format.toUpperCase()}
                        </div>
                        <div className="mt-1.5 h-1 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[var(--cg-accent)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--cg-ink-muted)]">
                        {pct}%
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[var(--cg-ink-muted)] py-6 text-center">
                Nenhum livro marcado como &quot;Lendo&quot; ainda. Crie estantes e importe PDFs, EPUBs ou outros arquivos na Biblioteca.
              </p>
            )}
          </section>

          <section className="p-5 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Images className="w-4 h-4 text-[var(--cg-accent-text)]" />
                <h2 className="text-sm font-semibold text-[var(--cg-ink)]">Recentes no Museu</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('arq_museu')}
                className="inline-flex items-center gap-1 text-xs text-[var(--cg-accent-text)] hover:underline"
              >
                <span>Abrir Museu</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {recentPhotos.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {recentPhotos.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate('arq_museu')}
                    className="aspect-square rounded-lg overflow-hidden border border-[var(--cg-border)] hover:border-[var(--cg-accent)]"
                  >
                    <img
                      src={item.thumbDataUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--cg-ink-muted)] py-6 text-center">
                Crie galerias no Museu para guardar fotos, marcar pessoas e organizar a árvore genealógica.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
