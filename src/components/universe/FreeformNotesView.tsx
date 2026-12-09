import { useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Columns2,
  Heading,
  ImagePlus,
  LayoutGrid,
  Minus,
  Palette,
  Plus,
  Quote,
  Search,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import type { FreeformCard, VaultNote } from '../../types/vault';
import { generateId } from '../../utils/vaultLogic';

interface FreeformNotesViewProps {
  notes: VaultNote[];
  activeNoteId: string | null;
  onSelectNote: (id: string) => void;
  onCreateFreeformNote: () => void;
  onUpdateNote: (id: string, patch: Partial<VaultNote>) => void;
  onDeleteNote: (id: string) => void;
}

const PAGE_BG_PRESETS = [
  { label: 'Ardósia', hex: '#12161F' },
  { label: 'Obsidiana', hex: '#0D0E12' },
  { label: 'Índigo', hex: '#141326' },
  { label: 'Bosque', hex: '#0F1A15' },
  { label: 'Vinho', hex: '#1D1118' },
  { label: 'Âmbar', hex: '#1C1710' },
];

const CARD_ACCENTS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899', '#06B6D4', '#94A3B8'];
const CARD_BGS = ['#181E29', '#1D1829', '#14221D', '#241C14', '#26161F', '#152028', 'transparent'];

const FONT_CLASSES: Record<NonNullable<VaultNote['freeformFont']>, string> = {
  sans: 'font-sans',
  serif: 'font-serif',
  display: 'font-editorial',
  mono: 'font-mono',
};

function ensureCards(note: VaultNote): FreeformCard[] {
  if (Array.isArray(note.freeformCards) && note.freeformCards.length > 0) {
    return note.freeformCards;
  }
  if (note.blocks && note.blocks.length > 0) {
    return note.blocks.map((b) => ({
      id: b.id,
      kind: b.type === 'h1' || b.type === 'h2' ? 'heading' : b.type === 'quote' ? 'quote' : 'text',
      content: b.content,
      span: 2,
      align: 'left',
      fontSize: b.type === 'h1' ? 'xl' : 'md',
    }));
  }
  return [
    {
      id: generateId('ffc'),
      kind: 'heading',
      content: '',
      span: 2,
      align: 'left',
      fontSize: 'xl',
      accentColor: '#3B82F6',
    },
    {
      id: generateId('ffc'),
      kind: 'card',
      title: 'Ideia principal',
      content: '',
      span: 1,
      bgColor: '#181E29',
      accentColor: '#3B82F6',
      align: 'left',
      fontSize: 'md',
    },
  ];
}

export function FreeformNotesView({
  notes,
  activeNoteId,
  onSelectNote,
  onCreateFreeformNote,
  onUpdateNote,
  onDeleteNote,
}: FreeformNotesViewProps) {
  const [query, setQuery] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageTargetRef = useRef<string | null>(null);

  const freeNotes = useMemo(
    () =>
      notes
        .filter((n) => n.noteStyle === 'livre')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [notes]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return freeNotes;
    return freeNotes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        (n.freeformCards || []).some(
          (c) => c.content.toLowerCase().includes(q) || (c.title || '').toLowerCase().includes(q)
        )
    );
  }, [freeNotes, query]);

  const activeNote = useMemo(
    () => freeNotes.find((n) => n.id === activeNoteId) || freeNotes[0] || null,
    [freeNotes, activeNoteId]
  );

  const cards = useMemo(() => (activeNote ? ensureCards(activeNote) : []), [activeNote]);

  const updateCards = (next: FreeformCard[]) => {
    if (!activeNote) return;
    onUpdateNote(activeNote.id, { freeformCards: next });
  };

  const addCard = (kind: FreeformCard['kind']) => {
    if (!activeNote) return;
    const item: FreeformCard = {
      id: generateId('ffc'),
      kind,
      title: kind === 'card' ? 'Novo bloco' : undefined,
      content: '',
      span: kind === 'card' || kind === 'image' ? 1 : 2,
      bgColor: kind === 'card' ? '#181E29' : kind === 'quote' ? '#1D1829' : 'transparent',
      accentColor: '#3B82F6',
      align: 'left',
      fontSize: kind === 'heading' ? 'xl' : 'md',
      items:
        kind === 'checklist'
          ? [{ id: generateId('chk'), text: 'Item 1', checked: false }]
          : undefined,
    };
    updateCards([...cards, item]);
    setSelectedCardId(item.id);
  };

  const patchCard = (id: string, patch: Partial<FreeformCard>) => {
    updateCards(cards.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const moveCard = (id: string, dir: -1 | 1) => {
    const idx = cards.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const target = idx + dir;
    if (target < 0 || target >= cards.length) return;
    const next = [...cards];
    [next[idx], next[target]] = [next[target], next[idx]];
    updateCards(next);
  };

  const removeCard = (id: string) => {
    updateCards(cards.filter((c) => c.id !== id));
    if (selectedCardId === id) setSelectedCardId(null);
  };

  const handleImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl || !imageTargetRef.current) return;
      patchCard(imageTargetRef.current, { imageUrl: dataUrl });
      imageTargetRef.current = null;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex h-full min-h-0 bg-[var(--cg-bg)]">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImageFile(f);
          e.target.value = '';
        }}
      />

      {/* Left freeform notes sidebar */}
      <aside className="w-60 shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-sidebar)] flex flex-col min-h-0">
        <div className="p-3 border-b border-[var(--cg-border)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--cg-ink)]">Notas livres</span>
            <button
              type="button"
              onClick={onCreateFreeformNote}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nova</span>
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--cg-ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar notas..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filtered.map((n) => {
            const active = activeNote?.id === n.id;
            return (
              <div
                key={n.id}
                className={`group flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors border ${
                  active
                    ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/40 text-[var(--cg-ink)] font-medium'
                    : 'border-transparent text-[var(--cg-ink-muted)] hover:bg-white/[0.04] hover:text-[var(--cg-ink)]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/20"
                  style={{ backgroundColor: n.freeformBg || '#12161F' }}
                />
                <button
                  type="button"
                  onClick={() => onSelectNote(n.id)}
                  className="flex-1 min-w-0 text-left truncate"
                >
                  {n.title || 'Nota sem título'}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNote(n.id)}
                  title="Excluir nota"
                  className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-rose-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
          {freeNotes.length === 0 && (
            <div className="px-3 py-8 text-center text-xs text-[var(--cg-ink-muted)] space-y-2">
              <p>Crie páginas visuais livres com cartões, cores, listas e imagens.</p>
              <button
                type="button"
                onClick={onCreateFreeformNote}
                className="px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white text-xs font-medium"
              >
                Criar nota livre
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Canva-inspired visual page studio */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        {activeNote ? (
          <>
            {/* Compact visual toolbar */}
            <div className="px-4 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 pr-2 border-r border-[var(--cg-border)]">
                <button
                  type="button"
                  onClick={() => addCard('heading')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
                  title="Adicionar título"
                >
                  <Heading className="w-3.5 h-3.5" />
                  <span>Título</span>
                </button>
                <button
                  type="button"
                  onClick={() => addCard('text')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
                  title="Adicionar texto"
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>Texto</span>
                </button>
                <button
                  type="button"
                  onClick={() => addCard('card')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
                  title="Adicionar cartão visual"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Cartão</span>
                </button>
                <button
                  type="button"
                  onClick={() => addCard('checklist')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
                  title="Adicionar lista"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Lista</span>
                </button>
                <button
                  type="button"
                  onClick={() => addCard('quote')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
                  title="Adicionar destaque/citação"
                >
                  <Quote className="w-3.5 h-3.5" />
                  <span>Citação</span>
                </button>
                <button
                  type="button"
                  onClick={() => addCard('image')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
                  title="Adicionar imagem"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Imagem</span>
                </button>
                <button
                  type="button"
                  onClick={() => addCard('divider')}
                  className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
                  title="Divisor"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Page style controls */}
              <div className="flex items-center gap-1.5 ml-auto">
                <Palette className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                {PAGE_BG_PRESETS.map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    title={`Fundo ${p.label}`}
                    onClick={() => onUpdateNote(activeNote.id, { freeformBg: p.hex })}
                    className={`w-4 h-4 rounded-full border transition-transform ${
                      (activeNote.freeformBg || '#12161F') === p.hex
                        ? 'border-white scale-110'
                        : 'border-white/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: p.hex }}
                  />
                ))}
                <select
                  aria-label="Tipografia da nota"
                  value={activeNote.freeformFont || 'sans'}
                  onChange={(e) =>
                    onUpdateNote(activeNote.id, {
                      freeformFont: e.target.value as VaultNote['freeformFont'],
                    })
                  }
                  className="ml-2 px-2 py-1 text-xs rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none"
                >
                  <option value="sans">Sans</option>
                  <option value="serif">Serif</option>
                  <option value="display">Editorial</option>
                  <option value="mono">Mono</option>
                </select>
              </div>
            </div>

            {/* Visual Page Canvas */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-10">
              <div
                className={`max-w-4xl mx-auto rounded-2xl border border-[var(--cg-border)] p-6 sm:p-10 shadow-xl space-y-6 transition-colors ${
                  FONT_CLASSES[activeNote.freeformFont || 'sans']
                }`}
                style={{ backgroundColor: activeNote.freeformBg || '#12161F' }}
              >
                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) => onUpdateNote(activeNote.id, { title: e.target.value })}
                  placeholder="Título da página..."
                  className="w-full bg-transparent text-3xl font-bold text-[var(--cg-ink)] placeholder:text-white/25 focus:outline-none"
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {cards.map((card) => {
                    const isSelected = selectedCardId === card.id;
                    const alignClass =
                      card.align === 'center'
                        ? 'text-center'
                        : card.align === 'right'
                          ? 'text-right'
                          : 'text-left';

                    return (
                      <div
                        key={card.id}
                        onClick={() => setSelectedCardId(card.id)}
                        className={`relative group rounded-xl transition-all ${
                          card.span === 2 ? 'md:col-span-2' : 'md:col-span-1'
                        } ${
                          card.kind === 'card' || card.kind === 'quote'
                            ? 'p-4 border'
                            : card.kind === 'divider'
                              ? 'py-2'
                              : 'p-2'
                        } ${
                          isSelected
                            ? 'ring-1 ring-[var(--cg-accent)] border-[var(--cg-accent)]/60'
                            : 'border-white/10 hover:border-white/20'
                        }`}
                        style={{
                          backgroundColor:
                            card.kind === 'card' || card.kind === 'quote'
                              ? card.bgColor || '#181E29'
                              : 'transparent',
                          borderLeftWidth: card.kind === 'quote' ? '3px' : undefined,
                          borderLeftColor:
                            card.kind === 'quote' ? card.accentColor || '#3B82F6' : undefined,
                        }}
                      >
                        {/* Floating inline controls on selection/hover */}
                        <div
                          className={`absolute -top-3 right-2 z-10 flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#0E1116] border border-[var(--cg-border)] shadow transition-opacity ${
                            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              patchCard(card.id, { span: card.span === 2 ? 1 : 2 });
                            }}
                            title="Alternar largura (1 ou 2 colunas)"
                            className="p-1 text-[var(--cg-ink-muted)] hover:text-white"
                          >
                            <Columns2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              patchCard(card.id, {
                                align:
                                  card.align === 'left'
                                    ? 'center'
                                    : card.align === 'center'
                                      ? 'right'
                                      : 'left',
                              });
                            }}
                            title="Alinhamento"
                            className="p-1 text-[var(--cg-ink-muted)] hover:text-white"
                          >
                            {card.align === 'center' ? (
                              <AlignCenter className="w-3 h-3" />
                            ) : card.align === 'right' ? (
                              <AlignRight className="w-3 h-3" />
                            ) : (
                              <AlignLeft className="w-3 h-3" />
                            )}
                          </button>
                          {(card.kind === 'card' || card.kind === 'quote') && (
                            <div className="flex items-center gap-0.5 px-1 border-l border-[var(--cg-border)]">
                              {CARD_ACCENTS.slice(0, 5).map((hex) => (
                                <button
                                  key={hex}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    patchCard(card.id, { accentColor: hex });
                                  }}
                                  className="w-2.5 h-2.5 rounded-full border border-white/25"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                              {CARD_BGS.slice(0, 4).map((bg) => (
                                <button
                                  key={bg}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    patchCard(card.id, { bgColor: bg });
                                  }}
                                  className="w-2.5 h-2.5 rounded-sm border border-white/30"
                                  style={{ backgroundColor: bg }}
                                />
                              ))}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveCard(card.id, -1);
                            }}
                            title="Mover acima"
                            className="p-1 text-[var(--cg-ink-muted)] hover:text-white"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveCard(card.id, 1);
                            }}
                            title="Mover abaixo"
                            className="p-1 text-[var(--cg-ink-muted)] hover:text-white"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeCard(card.id);
                            }}
                            title="Remover bloco"
                            className="p-1 text-[var(--cg-ink-muted)] hover:text-rose-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>

                        {card.kind === 'divider' && <hr className="border-white/15" />}

                        {card.kind === 'heading' && (
                          <input
                            type="text"
                            value={card.content}
                            onChange={(e) => patchCard(card.id, { content: e.target.value })}
                            placeholder="Subtítulo ou seção..."
                            className={`w-full bg-transparent text-xl font-semibold text-[var(--cg-ink)] placeholder:text-white/25 focus:outline-none ${alignClass}`}
                          />
                        )}

                        {card.kind === 'text' && (
                          <textarea
                            rows={3}
                            value={card.content}
                            onChange={(e) => patchCard(card.id, { content: e.target.value })}
                            placeholder="Escreva livremente..."
                            className={`w-full bg-transparent text-sm leading-relaxed text-[var(--cg-ink)] placeholder:text-white/25 focus:outline-none resize-y ${alignClass}`}
                          />
                        )}

                        {card.kind === 'card' && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: card.accentColor || '#3B82F6' }}
                              />
                              <input
                                type="text"
                                value={card.title || ''}
                                onChange={(e) => patchCard(card.id, { title: e.target.value })}
                                placeholder="Título do cartão..."
                                className={`w-full bg-transparent text-sm font-semibold text-[var(--cg-ink)] placeholder:text-white/30 focus:outline-none ${alignClass}`}
                              />
                            </div>
                            <textarea
                              rows={3}
                              value={card.content}
                              onChange={(e) => patchCard(card.id, { content: e.target.value })}
                              placeholder="Conteúdo visual do cartão..."
                              className={`w-full bg-transparent text-xs leading-relaxed text-[var(--cg-ink-muted)] placeholder:text-white/20 focus:outline-none resize-y ${alignClass}`}
                            />
                          </div>
                        )}

                        {card.kind === 'quote' && (
                          <textarea
                            rows={2}
                            value={card.content}
                            onChange={(e) => patchCard(card.id, { content: e.target.value })}
                            placeholder="Destaque ou citação..."
                            className={`w-full bg-transparent text-sm italic leading-relaxed text-[var(--cg-ink)] placeholder:text-white/25 focus:outline-none resize-y ${alignClass}`}
                          />
                        )}

                        {card.kind === 'checklist' && (
                          <div className="space-y-1.5">
                            {(card.items || []).map((item) => (
                              <div key={item.id} className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={item.checked}
                                  onChange={() =>
                                    patchCard(card.id, {
                                      items: (card.items || []).map((it) =>
                                        it.id === item.id ? { ...it, checked: !it.checked } : it
                                      ),
                                    })
                                  }
                                  className="rounded border-white/30 accent-[var(--cg-accent)]"
                                />
                                <input
                                  type="text"
                                  value={item.text}
                                  onChange={(e) =>
                                    patchCard(card.id, {
                                      items: (card.items || []).map((it) =>
                                        it.id === item.id ? { ...it, text: e.target.value } : it
                                      ),
                                    })
                                  }
                                  className={`flex-1 bg-transparent text-xs focus:outline-none ${
                                    item.checked
                                      ? 'line-through text-[var(--cg-ink-muted)]'
                                      : 'text-[var(--cg-ink)]'
                                  }`}
                                />
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                patchCard(card.id, {
                                  items: [
                                    ...(card.items || []),
                                    { id: generateId('chk'), text: '', checked: false },
                                  ],
                                })
                              }
                              className="text-[11px] text-[var(--cg-accent-text)] hover:underline"
                            >
                              + Adicionar item
                            </button>
                          </div>
                        )}

                        {card.kind === 'image' && (
                          <div className="space-y-2">
                            {card.imageUrl ? (
                              <div className="relative rounded-lg overflow-hidden border border-white/10">
                                <img
                                  src={card.imageUrl}
                                  alt={card.content || 'Imagem da nota'}
                                  className="w-full max-h-72 object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    imageTargetRef.current = card.id;
                                    fileRef.current?.click();
                                  }}
                                  className="absolute bottom-2 right-2 px-2 py-1 rounded bg-black/70 text-[11px] text-white hover:bg-black"
                                >
                                  Trocar imagem
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  imageTargetRef.current = card.id;
                                  fileRef.current?.click();
                                }}
                                className="w-full py-10 rounded-xl border border-dashed border-white/20 flex flex-col items-center justify-center gap-1.5 text-xs text-[var(--cg-ink-muted)] hover:border-[var(--cg-accent)] hover:text-white"
                              >
                                <ImagePlus className="w-5 h-5" />
                                <span>Enviar imagem</span>
                              </button>
                            )}
                            <input
                              type="text"
                              value={card.content}
                              onChange={(e) => patchCard(card.id, { content: e.target.value })}
                              placeholder="Legenda (opcional)..."
                              className="w-full bg-transparent text-[11px] text-[var(--cg-ink-muted)] focus:outline-none text-center"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <Sparkles className="w-10 h-10 text-[var(--cg-ink-muted)] opacity-40" />
            <div className="text-sm font-medium text-[var(--cg-ink)]">Notas em formato livre</div>
            <p className="text-xs text-[var(--cg-ink-muted)] max-w-sm">
              Combine cartões coloridos, títulos, listas, citações e imagens em páginas visuais leves.
            </p>
            <button
              type="button"
              onClick={onCreateFreeformNote}
              className="px-4 py-2 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium"
            >
              Nova nota livre
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
