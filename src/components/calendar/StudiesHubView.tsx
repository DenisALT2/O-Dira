import { useMemo, useState } from 'react';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Layers,
  RotateCcw,
  RotateCw,
  Shuffle,
  Users,
} from 'lucide-react';
import type {
  CalendarWorkspaceData,
  ProfessorProfile,
  StudyDocument,
  StudySubTab,
} from '../../types/vault';
import { TimetableView } from './TimetableView';
import { ProfessorsView } from './ProfessorsView';
import { StudyGalleryView } from './StudyGalleryView';
import { BlackboardGalleryView } from './BlackboardGalleryView';

interface StudiesHubViewProps {
  data: CalendarWorkspaceData;
  subTab: StudySubTab;
  onSelectSubTab: (tab: StudySubTab) => void;
  activeProfessorId: string | null;
  onSelectProfessorId: (id: string | null) => void;
  activeStudyDocId: string | null;
  onSelectStudyDocId: (id: string | null) => void;
  onUpdateData: (updater: (prev: CalendarWorkspaceData) => CalendarWorkspaceData) => void;
  onCreateStudyDocForSubject: (subject: string, profId?: string) => void;
  onCreateStudyDocForProfessor: (prof: ProfessorProfile) => void;
  onOpenCalendar: () => void;
  externalCreateTrigger?: number;
  onExportBlackboardToGallery?: (name: string, blob: Blob) => Promise<void>;
  onNotify?: (msg: string) => void;
}

interface GeneratedFlashcard {
  id: string;
  subject: string;
  sourceTitle: string;
  front: string;
  back: string;
}

type FlashcardMark = 'remembered' | 'review';

const SUBTABS: Array<{ id: StudySubTab; label: string; icon: typeof Clock }> = [
  { id: 'horarios', label: 'Horários', icon: Clock },
  { id: 'professores', label: 'Professores', icon: Users },
  { id: 'materiais', label: 'Materiais', icon: BookOpen },
  { id: 'lousa', label: 'Lousa', icon: Camera },
];

function generateFlashcardsFromDocs(docs: StudyDocument[]): GeneratedFlashcard[] {
  const cards: GeneratedFlashcard[] = [];
  const seen = new Set<string>();

  const pushCard = (subject: string, sourceTitle: string, frontRaw: string, backRaw: string) => {
    const front = frontRaw.trim();
    const back = backRaw.trim();
    if (!front || !back || front.toLowerCase() === back.toLowerCase()) return;
    const key = `${front.toLowerCase()}::${back.slice(0, 60).toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    cards.push({
      id: `fc_${cards.length + 1}`,
      subject: subject.trim() || 'Estudos',
      sourceTitle: sourceTitle.trim() || 'Anotação',
      front,
      back,
    });
  };

  for (const doc of docs) {
    const startCount = cards.length;
    const blocks = doc.blocks || [];

    // 1. Heading -> following content blocks
    for (let i = 0; i < blocks.length; i += 1) {
      const b = blocks[i];
      const text = (b.content || '').trim();
      if (!text) continue;
      if (b.type === 'h1' || b.type === 'h2' || b.type === 'h3') {
        const answers: string[] = [];
        for (let j = i + 1; j < blocks.length; j += 1) {
          const next = blocks[j];
          if (next.type === 'h1' || next.type === 'h2' || next.type === 'h3') break;
          if (next.content?.trim()) answers.push(next.content.trim());
          if (answers.length >= 3) break;
        }
        if (answers.length > 0) {
          pushCard(doc.subject, doc.title, text, answers.join('\n'));
        }
      } else if (
        b.type === 'bullet' ||
        b.type === 'numbered' ||
        b.type === 'paragraph' ||
        b.type === 'callout' ||
        b.type === 'quote'
      ) {
        // 2. Definition / Q&A separator (`:` or `—` or `->`)
        const sepMatch = text.match(/^([^:—\n]{3,80})(?:\s*[:—]\s*|\s*->\s*)(.{6,})$/);
        if (sepMatch) {
          pushCard(doc.subject, doc.title, sepMatch[1], sepMatch[2]);
        }
      }
    }

    // 3. Fallback card from document title + summary or first text blocks
    if (cards.length === startCount) {
      const fallbackBack =
        doc.summary?.trim() ||
        blocks
          .map((b) => (b.content || '').trim())
          .filter(Boolean)
          .slice(0, 3)
          .join('\n');
      if (fallbackBack) {
        pushCard(doc.subject, doc.title, doc.title, fallbackBack);
      }
    }
  }

  return cards;
}

export function StudiesHubView({
  data,
  subTab,
  onSelectSubTab,
  activeProfessorId,
  onSelectProfessorId,
  activeStudyDocId,
  onSelectStudyDocId,
  onUpdateData,
  onCreateStudyDocForSubject,
  onCreateStudyDocForProfessor,
  onOpenCalendar,
  externalCreateTrigger,
  onExportBlackboardToGallery,
  onNotify,
}: StudiesHubViewProps) {
  const [flashcardsMode, setFlashcardsMode] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [onlyReviewMode, setOnlyReviewMode] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [marks, setMarks] = useState<Record<string, FlashcardMark>>({});

  const allFlashcards = useMemo(
    () => generateFlashcardsFromDocs(data.studyDocs),
    [data.studyDocs]
  );

  const flashcardSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const c of allFlashcards) set.add(c.subject);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [allFlashcards]);

  const deck = useMemo(() => {
    let list =
      subjectFilter === 'all'
        ? [...allFlashcards]
        : allFlashcards.filter((c) => c.subject === subjectFilter);
    if (onlyReviewMode) {
      list = list.filter((c) => marks[c.id] === 'review');
    }
    if (shuffleSeed > 0) {
      list.sort((a, b) => {
        const ha = (a.id.charCodeAt(a.id.length - 1) * 31 + shuffleSeed * 17) % 97;
        const hb = (b.id.charCodeAt(b.id.length - 1) * 31 + shuffleSeed * 17) % 97;
        return ha - hb;
      });
    }
    return list;
  }, [allFlashcards, marks, onlyReviewMode, shuffleSeed, subjectFilter]);

  const rememberedCount = useMemo(
    () => Object.values(marks).filter((m) => m === 'remembered').length,
    [marks]
  );
  const reviewCount = useMemo(
    () => Object.values(marks).filter((m) => m === 'review').length,
    [marks]
  );

  const safeIndex = deck.length > 0 ? Math.min(cardIndex, deck.length) : 0;
  const activeCard = safeIndex < deck.length ? deck[safeIndex] : null;

  const markCard = (status: FlashcardMark) => {
    if (!activeCard) return;
    setMarks((prev) => ({ ...prev, [activeCard.id]: status }));
    setFlipped(false);
    setCardIndex((prev) => prev + 1);
  };

  const resetSession = (reviewOnly = false) => {
    setOnlyReviewMode(reviewOnly);
    setCardIndex(0);
    setFlipped(false);
    if (!reviewOnly) {
      setMarks({});
    }
  };

  return (
    <div className="h-full flex flex-col bg-transparent">
      {/* Clean top subtab bar */}
      <div className="px-5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center gap-1 overflow-x-auto shrink-0">
        {SUBTABS.map(({ id, label, icon: Icon }) => {
          const active = !flashcardsMode && subTab === id;
          const count =
            id === 'professores'
              ? data.professors.length
              : id === 'materiais'
                ? data.studyDocs.length
                : id === 'lousa'
                  ? (data.blackboardPhotos || []).length
                  : 0;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setFlashcardsMode(false);
                onSelectSubTab(id);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'border-[var(--cg-accent)] text-[var(--cg-text)]'
                  : 'border-transparent text-[var(--cg-text-muted)] hover:text-[var(--cg-text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {count > 0 && (
                <span className="font-mono text-[10px] tabular-nums opacity-65">{count}</span>
              )}
            </button>
          );
        })}

        {/* Quick Review Flashcards Mode Tab */}
        <button
          type="button"
          onClick={() => {
            setFlashcardsMode(true);
            setCardIndex(0);
            setFlipped(false);
          }}
          className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
            flashcardsMode
              ? 'border-[var(--cg-accent)] text-[var(--cg-text)]'
              : 'border-transparent text-[var(--cg-text-muted)] hover:text-[var(--cg-text)]'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
          <span>Flashcards</span>
          {allFlashcards.length > 0 && (
            <span className="font-mono text-[10px] tabular-nums opacity-65">
              {allFlashcards.length}
            </span>
          )}
        </button>
      </div>

      {/* Subtab Content */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {flashcardsMode ? (
          <div className="h-full overflow-y-auto p-5 sm:p-8 flex flex-col items-center">
            <div className="w-full max-w-2xl space-y-5">
              {/* Header & Filters */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[var(--cg-ink)]">
                    Revisão Rápida · Flashcards
                  </h2>
                  <p className="text-xs text-[var(--cg-ink-muted)]">
                    Gerados automaticamente dos seus materiais e anotações de estudo.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={subjectFilter}
                    onChange={(e) => {
                      setSubjectFilter(e.target.value);
                      setCardIndex(0);
                      setFlipped(false);
                    }}
                    aria-label="Filtrar matéria dos flashcards"
                    className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                  >
                    <option value="all">Todas as matérias</option>
                    {flashcardSubjects.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setShuffleSeed((s) => s + 1);
                      setCardIndex(0);
                      setFlipped(false);
                    }}
                    title="Embaralhar cartas"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Embaralhar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => resetSession(false)}
                    title="Reiniciar sessão"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reiniciar</span>
                  </button>
                </div>
              </div>

              {/* Session Progress & Counters */}
              <div className="p-3 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] space-y-2">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-[var(--cg-ink-muted)]">
                    {deck.length === 0
                      ? '0 cartas'
                      : `${Math.min(safeIndex + 1, deck.length)} / ${deck.length}`}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-400">Lembrei: {rememberedCount}</span>
                    <span className="text-amber-400">Revisar: {reviewCount}</span>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full bg-[var(--cg-accent)] transition-all duration-300"
                    style={{
                      width: `${
                        deck.length === 0
                          ? 0
                          : Math.min(100, Math.round((safeIndex / deck.length) * 100))
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* Deck Body */}
              {allFlashcards.length === 0 ? (
                <div className="p-10 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-center space-y-3">
                  <Layers className="w-8 h-8 mx-auto text-[var(--cg-ink-muted)] opacity-60" />
                  <div className="text-sm font-medium text-[var(--cg-ink)]">
                    Nenhum flashcard disponível ainda
                  </div>
                  <p className="text-xs text-[var(--cg-ink-muted)] max-w-md mx-auto">
                    Crie anotações em Materiais com títulos, resumos ou tópicos no formato
                    &ldquo;Conceito: explicação&rdquo; para gerar flashcards automaticamente.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFlashcardsMode(false);
                      onSelectSubTab('materiais');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[var(--cg-accent)] text-white text-xs font-medium"
                  >
                    Ir para Materiais
                  </button>
                </div>
              ) : !activeCard ? (
                <div className="p-8 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-center space-y-4">
                  <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-400" />
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-[var(--cg-ink)]">
                      Sessão concluída!
                    </h3>
                    <p className="text-xs text-[var(--cg-ink-muted)]">
                      Você marcou <strong className="text-emerald-400">{rememberedCount}</strong>{' '}
                      como Lembrei e <strong className="text-amber-400">{reviewCount}</strong> para
                      Revisar.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {reviewCount > 0 && (
                      <button
                        type="button"
                        onClick={() => resetSession(true)}
                        className="px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-medium hover:bg-amber-500/30"
                      >
                        Revisar apenas pendentes ({reviewCount})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => resetSession(false)}
                      className="px-4 py-2 rounded-xl bg-[var(--cg-accent)] text-white text-xs font-medium"
                    >
                      Recomeçar baralho completo
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Flip Card */}
                  <button
                    type="button"
                    onClick={() => setFlipped((v) => !v)}
                    className={`w-full min-h-[260px] p-6 sm:p-8 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between shadow-xl ${
                      flipped
                        ? 'bg-[#111927] border-[var(--cg-accent)]/60'
                        : 'bg-[var(--cg-surface)] border-[var(--cg-border)] hover:border-[var(--cg-accent)]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded-full bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium">
                        {activeCard.subject}
                      </span>
                      <span className="font-mono uppercase tracking-wider text-[10px] text-[var(--cg-ink-muted)]">
                        {flipped ? 'Verso · Resposta' : 'Frente · Pergunta'}
                      </span>
                    </div>

                    <div className="my-6 text-center px-2">
                      {!flipped ? (
                        <div className="text-lg sm:text-xl font-semibold text-[var(--cg-ink)] leading-snug">
                          {activeCard.front}
                        </div>
                      ) : (
                        <div className="text-sm sm:text-base text-[var(--cg-ink)] whitespace-pre-line leading-relaxed">
                          {activeCard.back}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
                      <span className="truncate">Fonte: {activeCard.sourceTitle}</span>
                      <span className="inline-flex items-center gap-1 shrink-0 text-[var(--cg-accent-text)]">
                        <RotateCw className="w-3 h-3" />
                        <span>{flipped ? 'Ver frente' : 'Virar carta'}</span>
                      </span>
                    </div>
                  </button>

                  {/* Action Controls */}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => markCard('review')}
                      className="py-2.5 px-4 rounded-xl border border-amber-400/35 bg-amber-500/12 text-amber-300 hover:bg-amber-500/20 text-xs font-semibold transition-colors"
                    >
                      Revisar
                    </button>
                    <button
                      type="button"
                      onClick={() => markCard('remembered')}
                      className="py-2.5 px-4 rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 text-xs font-semibold transition-colors"
                    >
                      Lembrei
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {subTab === 'horarios' && (
              <TimetableView
                data={data}
                onUpdateData={onUpdateData}
                onOpenProfessor={(profId) => {
                  onSelectProfessorId(profId);
                  onSelectSubTab('professores');
                }}
                onCreateStudyDocForSubject={(subject, profId) => {
                  onCreateStudyDocForSubject(subject, profId);
                  onSelectSubTab('materiais');
                }}
                externalCreateTrigger={externalCreateTrigger}
              />
            )}

            {subTab === 'professores' && (
              <ProfessorsView
                data={data}
                selectedId={activeProfessorId}
                onSelectId={onSelectProfessorId}
                onUpdateData={onUpdateData}
                onOpenStudyDoc={(docId) => {
                  onSelectStudyDocId(docId);
                  onSelectSubTab('materiais');
                }}
                onCreateStudyDocForProfessor={(prof) => {
                  onCreateStudyDocForProfessor(prof);
                  onSelectSubTab('materiais');
                }}
                onOpenTimetable={() => onSelectSubTab('horarios')}
                onOpenCalendar={onOpenCalendar}
                externalCreateTrigger={externalCreateTrigger}
              />
            )}

            {subTab === 'materiais' && (
              <StudyGalleryView
                data={data}
                activeDocId={activeStudyDocId}
                onSelectDocId={onSelectStudyDocId}
                onUpdateData={onUpdateData}
                onOpenProfessor={(profId) => {
                  onSelectProfessorId(profId);
                  onSelectSubTab('professores');
                }}
                externalCreateTrigger={externalCreateTrigger}
              />
            )}

            {subTab === 'lousa' && (
              <BlackboardGalleryView
                data={data}
                onUpdateData={onUpdateData}
                onExportBlackboardToGallery={onExportBlackboardToGallery}
                onNotify={onNotify}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
