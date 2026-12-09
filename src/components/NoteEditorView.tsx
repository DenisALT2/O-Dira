import { useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Cloud,
  Columns2,
  Copy,
  Download,
  FileOutput,
  FileText,
  FileType2,
  Heading2,
  History,
  ImagePlus,
  Link2,
  List,
  ListTree,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  PanelRight,
  Pin,
  Plus,
  RotateCcw,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  BlockType,
  EditorialStatus,
  EntityType,
  NoteBlock,
  VaultNote,
} from '../types/vault';
import { ENTITY_TYPE_LABELS, STATUS_LABELS } from '../types/vault';
import { getEntitySingular, getStatusLabel } from '../data/settingsDefaults';
import {
  computeBacklinksAndUnlinked,
  countNoteWords,
  formatShortDatePt,
  generateId,
  normalizeText,
  resolveNoteByTitleOrAlias,
  serializeNoteToMarkdown,
} from '../utils/vaultLogic';
import { triggerFileDownload } from '../store/vaultDb';
import { WordCraftEditor } from './wordcraft/WordCraftEditor';
import { LocalGraphSvg } from './LocalGraphSvg';
import { useContextMenu } from './ContextMenu';
import { MediaImportModal } from './MediaImportModal';

interface NoteEditorViewProps {
  notes: VaultNote[];
  openTabIds: string[];
  activeNoteId: string | null;
  splitNoteId: string | null;
  focusMode: boolean;
  settings?: AppSettings;
  onOpenAvatarStudio?: () => void;
  onToggleFocus: () => void;
  onSelectNote: (noteId: string) => void;
  onCloseTab: (noteId: string) => void;
  onCloseOtherTabs?: (noteId: string) => void;
  onSetSplitNote: (noteId: string | null) => void;
  onUpdateNote: (noteId: string, updater: (note: VaultNote) => VaultNote) => void;
  onDeleteNote: (noteId: string) => void;
  onDuplicateNote: (noteId: string) => void;
  onCreateLinkedNote: (title: string, initialContent?: string) => string;
  onSaveSnapshot: (noteId: string, label?: string) => void;
  onRestoreSnapshot: (noteId: string, snapshotId: string) => void;
  onLinkUnlinkedMention: (sourceNoteId: string, blockId: string, term: string, targetTitle: string) => void;
  onOpenNewNote: () => void;
}

const SLASH_OPTIONS: Array<{ type: BlockType; label: string; hint: string }> = [
  { type: 'paragraph', label: 'Parágrafo', hint: 'Texto contínuo' },
  { type: 'h1', label: 'Título 1', hint: 'Seção principal' },
  { type: 'h2', label: 'Título 2', hint: 'Subtítulo' },
  { type: 'h3', label: 'Título 3', hint: 'Tópico menor' },
  { type: 'bullet', label: 'Lista com marcador', hint: 'Outliner colapsável' },
  { type: 'numbered', label: 'Lista numerada', hint: 'Sequência ordenada' },
  { type: 'task', label: 'Tarefa', hint: 'Caixa de verificação global' },
  { type: 'quote', label: 'Citação', hint: 'Epígrafe ou fala' },
  { type: 'callout', label: 'Destaque', hint: 'Nota de consistência' },
  { type: 'table', label: 'Tabela editável', hint: 'Linhas e colunas' },
  { type: 'code', label: 'Bloco de código', hint: 'Texto monoespaçado' },
  { type: 'divider', label: 'Divisor', hint: 'Linha horizontal' },
];

function renderRichInline(
  text: string,
  allNotes: VaultNote[],
  onOpenLink: (target: string, openInSplit?: boolean) => void,
  onHoverLink: (note: VaultNote | null, targetTitle: string) => void
) {
  if (!text) return null;
  const parts = text.split(/(\[\[[^[\]]+\]\]|\(\([a-zA-Z0-9_-]+\)\))/g);
  const trailingPunct = new Map<number, string>();
  const trimmedParts = parts.slice();
  for (let i = 0; i < trimmedParts.length - 1; i++) {
    const p = trimmedParts[i];
    if (p.startsWith('[[') && p.endsWith(']]')) {
      const m = trimmedParts[i + 1].match(/^([.,;:!?)"”]+)/);
      if (m) {
        trailingPunct.set(i, m[1]);
        trimmedParts[i + 1] = trimmedParts[i + 1].slice(m[1].length);
      }
    }
  }
  return trimmedParts.map((part, idx) => {
    if (part.startsWith('[[') && part.endsWith(']]')) {
      const inner = part.slice(2, -2).trim();
      const [beforePipe, aliasPart] = inner.split('|');
      const [targetPart] = beforePipe.split('#');
      const target = targetPart.trim();
      const display = (aliasPart || target).trim();
      const resolved = resolveNoteByTitleOrAlias(target, allNotes);
      const punct = trailingPunct.get(idx) || '';
      return (
        <span key={idx} className="whitespace-nowrap">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLink(target, e.altKey || e.shiftKey);
            }}
            onMouseEnter={() => onHoverLink(resolved || null, target)}
            onMouseLeave={() => onHoverLink(null, '')}
            className={`inline font-medium underline underline-offset-2 decoration-1 transition-colors cursor-pointer ${
              resolved
                ? 'text-[#1D4ED8] dark:text-[#60A5FA] decoration-[#1D4ED8]/40 hover:decoration-[#1D4ED8]'
                : 'text-[#B45309] dark:text-[#FBBF24] decoration-dashed decoration-[#B45309]/60'
            }`}
            title={
              resolved
                ? `Abrir "${resolved.title}" (Shift+clique abre ao lado)`
                : `Nota "${target}" ainda não existe — clique para criar`
            }
          >
            {display}
          </button>
          {punct}
        </span>
      );
    }

    if (part.startsWith('((') && part.endsWith('))')) {
      const refId = part.slice(2, -2).trim();
      let foundBlock: NoteBlock | undefined;
      let foundNote: VaultNote | undefined;
      for (const n of allNotes) {
        const b = n.blocks.find((blk) => blk.id === refId);
        if (b) {
          foundBlock = b;
          foundNote = n;
          break;
        }
      }
      if (foundBlock && foundNote) {
        return (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLink(foundNote!.title, e.shiftKey);
            }}
            className="inline px-1.5 py-0.5 text-xs bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#CBD5E1] dark:border-[#334155] rounded text-[#1E293B] dark:text-[#E2E8F0] hover:border-[#1D4ED8]"
            title={`Transclusão de ${foundNote.title}`}
          >
            {foundBlock.content.slice(0, 90)}
          </button>
        );
      }
    }

    return <span key={idx}>{part}</span>;
  });
}

export function NoteEditorView({
  notes,
  openTabIds,
  activeNoteId,
  splitNoteId,
  focusMode,
  settings,
  onOpenAvatarStudio,
  onToggleFocus,
  onSelectNote,
  onCloseTab,
  onCloseOtherTabs,
  onSetSplitNote,
  onUpdateNote,
  onDeleteNote,
  onDuplicateNote,
  onCreateLinkedNote,
  onSaveSnapshot,
  onRestoreSnapshot,
  onLinkUnlinkedMention,
  onOpenNewNote,
}: NoteEditorViewProps) {
  const { openMenu } = useContextMenu();
  const ed = settings?.editor;
  const confirmDeletes = settings?.interaction.confirmDeletes !== false;
  const spellCheck = ed?.spellCheck !== false;

  const [inspectorOpen, setInspectorOpen] = useState(
    () => Boolean(settings?.editor.defaultInspectorOpen)
  );
  const [inspectorTab, setInspectorTab] = useState<'conexoes' | 'sumario' | 'historico'>('conexoes');
  const [graphDepth, setGraphDepth] = useState(1);
  const [showProps, setShowProps] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [wordCraftMode, setWordCraftMode] = useState(false);
  const [mediaModalOpen, setMediaModalOpen] = useState(false);

  const entityLabel = (t: EntityType) =>
    settings ? getEntitySingular(settings, t) : ENTITY_TYPE_LABELS[t];
  const statusLabel = (s: EditorialStatus) =>
    settings ? getStatusLabel(settings, s) : STATUS_LABELS[s];

  const editorMaxWidthClass =
    settings?.theme.editorWidth === 'estreita'
      ? 'max-w-[600px]'
      : settings?.theme.editorWidth === 'larga'
      ? 'max-w-[920px]'
      : settings?.theme.editorWidth === 'cheia'
      ? 'max-w-none'
      : 'max-w-[720px]';

  const editorLineHeightClass =
    settings?.theme.lineHeight === 'compacto'
      ? 'leading-[1.45]'
      : settings?.theme.lineHeight === 'amplo'
      ? 'leading-[1.9]'
      : 'leading-[1.68]';

  const availableInspectorTabs = [
    { id: 'conexoes' as const, label: 'Conexões', enabled: true },
    { id: 'sumario' as const, label: 'Sumário', enabled: ed?.showOutlineTab !== false },
    { id: 'historico' as const, label: 'Histórico', enabled: ed?.showHistoryTab !== false },
  ].filter((t) => t.enabled);

  const effectiveInspectorTab = availableInspectorTabs.some((t) => t.id === inspectorTab)
    ? inspectorTab
    : 'conexoes';
  const [wikiSuggest, setWikiSuggest] = useState<{
    blockId: string;
    query: string;
  } | null>(null);
  const [hoverPreview, setHoverPreview] = useState<{
    note: VaultNote | null;
    target: string;
  } | null>(null);
  const [newTag, setNewTag] = useState('');
  const [newAlias, setNewAlias] = useState('');
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeNote = notes.find((n) => n.id === activeNoteId) || notes[0] || null;
  const splitNote = splitNoteId ? notes.find((n) => n.id === splitNoteId) || null : null;

  const { backlinks, unlinkedMentions } = useMemo(() => {
    if (!activeNote) return { backlinks: [], unlinkedMentions: [] };
    return computeBacklinksAndUnlinked(activeNote, notes);
  }, [activeNote, notes]);

  const headings = useMemo(() => {
    if (!activeNote) return [];
    return activeNote.blocks.filter((b) => b.type === 'h1' || b.type === 'h2' || b.type === 'h3');
  }, [activeNote]);

  const wikiCandidates = useMemo(() => {
    if (!wikiSuggest) return [];
    const q = normalizeText(wikiSuggest.query);
    return notes
      .filter((n) => n.id !== activeNote?.id)
      .filter((n) => {
        if (!q) return true;
        if (normalizeText(n.title).includes(q)) return true;
        return n.aliases.some((a) => normalizeText(a).includes(q));
      })
      .slice(0, 6);
  }, [wikiSuggest, notes, activeNote?.id]);

  if (!activeNote) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
        <FileText className="w-8 h-8 text-[#94A3B8] opacity-50" />
        <button
          type="button"
          onClick={onOpenNewNote}
          title="Nova nota"
          aria-label="Criar nova nota"
          className="w-10 h-10 inline-flex items-center justify-center text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const wordCount = countNoteWords(activeNote);

  const openOrCreateWikilink = (target: string, openInSplit = false) => {
    const resolved = resolveNoteByTitleOrAlias(target, notes);
    if (!resolved && ed?.autoCreateWikilinks === false) return;
    const id = resolved ? resolved.id : onCreateLinkedNote(target);
    if (openInSplit) {
      onSetSplitNote(id);
    } else {
      onSelectNote(id);
      setEditingBlockId(null);
      setConfirmDelete(false);
    }
  };

  const updateBlock = (blockId: string, patch: Partial<NoteBlock>) => {
    onUpdateNote(activeNote.id, (n) => ({
      ...n,
      blocks: n.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    }));
  };

  const handleBlockTextChange = (block: NoteBlock, value: string) => {
    updateBlock(block.id, { content: value });

    if (ed?.enableSlashCommands !== false) {
      if (value === '/') {
        setSlashBlockId(block.id);
        setWikiSuggest(null);
        return;
      } else if (slashBlockId === block.id && !value.startsWith('/')) {
        setSlashBlockId(null);
      }
    } else if (slashBlockId === block.id) {
      setSlashBlockId(null);
    }

    if (ed?.enableWikilinkAutocomplete !== false) {
      const lastOpen = value.lastIndexOf('[[');
      const lastClose = value.lastIndexOf(']]');
      if (lastOpen !== -1 && lastOpen > lastClose) {
        const q = value.slice(lastOpen + 2);
        if (!q.includes('\n') && q.length <= 40) {
          setWikiSuggest({ blockId: block.id, query: q });
          return;
        }
      }
    }
    if (wikiSuggest?.blockId === block.id) {
      setWikiSuggest(null);
    }
  };

  const insertWikiCandidate = (block: NoteBlock, targetTitle: string) => {
    const lastOpen = block.content.lastIndexOf('[[');
    if (lastOpen === -1) return;
    const next = `${block.content.slice(0, lastOpen)}[[${targetTitle}]] `;
    updateBlock(block.id, { content: next });
    setWikiSuggest(null);
  };

  const addBlockAfter = (index: number, type?: BlockType, indent = 0) => {
    const defaultType: BlockType =
      type || (activeNote.editorMode === 'outliner' ? 'bullet' : 'paragraph');
    const created: NoteBlock = {
      id: generateId('blk'),
      type: defaultType,
      content: '',
      indent,
      checked: defaultType === 'task' ? false : undefined,
      tableData:
        defaultType === 'table'
          ? [
              ['Coluna 1', 'Coluna 2', 'Coluna 3'],
              ['—', '—', '—'],
            ]
          : undefined,
    };
    onUpdateNote(activeNote.id, (n) => {
      const copy = [...n.blocks];
      copy.splice(index + 1, 0, created);
      return { ...n, blocks: copy };
    });
    setEditingBlockId(created.id);
    setSlashBlockId(null);
  };

  const removeBlock = (blockId: string) => {
    onUpdateNote(activeNote.id, (n) => {
      if (n.blocks.length <= 1) {
        return {
          ...n,
          blocks: [{ id: n.blocks[0].id, type: 'paragraph', content: '', indent: 0 }],
        };
      }
      return { ...n, blocks: n.blocks.filter((b) => b.id !== blockId) };
    });
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= activeNote.blocks.length) return;
    onUpdateNote(activeNote.id, (n) => {
      const copy = [...n.blocks];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...n, blocks: copy };
    });
  };

  const duplicateBlock = (index: number) => {
    const src = activeNote.blocks[index];
    if (!src) return;
    const clone: NoteBlock = {
      ...src,
      id: generateId('blk'),
      tableData: src.tableData ? src.tableData.map((r) => [...r]) : undefined,
    };
    onUpdateNote(activeNote.id, (n) => {
      const copy = [...n.blocks];
      copy.splice(index + 1, 0, clone);
      return { ...n, blocks: copy };
    });
  };

  const extractBlockToNewNote = (block: NoteBlock) => {
    const rawTitle = block.content.replace(/\[\[|\]\]/g, '').trim().slice(0, 48) || 'Trecho extraído';
    onCreateLinkedNote(rawTitle, block.content);
    updateBlock(block.id, { content: `[[${rawTitle}]]` });
  };

  const applySlashType = (blockId: string, type: BlockType) => {
    updateBlock(blockId, {
      type,
      content: '',
      checked: type === 'task' ? false : undefined,
      tableData:
        type === 'table'
          ? [
              ['Atributo', 'Valor', 'Observação'],
              ['', '', ''],
            ]
          : undefined,
    });
    setSlashBlockId(null);
    setEditingBlockId(blockId);
  };

  const handleBlockKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>, block: NoteBlock, idx: number) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const nextIndent = e.shiftKey
        ? Math.max(0, block.indent - 1)
        : Math.min(4, block.indent + 1);
      updateBlock(block.id, { indent: nextIndent });
    } else if (e.key === 'Enter' && !e.shiftKey && block.type !== 'code') {
      e.preventDefault();
      if (wikiSuggest?.blockId === block.id && wikiCandidates.length > 0) {
        insertWikiCandidate(block, wikiCandidates[0].title);
        return;
      }
      const nextType: BlockType =
        block.type === 'bullet' || block.type === 'numbered' || block.type === 'task'
          ? block.type
          : activeNote.editorMode === 'outliner'
          ? 'bullet'
          : 'paragraph';
      addBlockAfter(idx, nextType, block.indent);
    } else if (e.key === 'Backspace' && block.content === '' && activeNote.blocks.length > 1) {
      e.preventDefault();
      const prevId = activeNote.blocks[Math.max(0, idx - 1)]?.id || null;
      removeBlock(block.id);
      setEditingBlockId(prevId);
    } else if (e.key === 'Escape') {
      setSlashBlockId(null);
      setWikiSuggest(null);
      setEditingBlockId(null);
    }
  };

  const handleCoverUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateNote(activeNote.id, (n) => ({ ...n, coverImage: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const exportNoteMd = (noteToExport: VaultNote) => {
    const md = serializeNoteToMarkdown(noteToExport);
    const safeName = noteToExport.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    triggerFileDownload(`${safeName || 'nota'}.md`, md, 'text/markdown;charset=utf-8');
  };

  const handleExportMd = () => exportNoteMd(activeNote);

  // Visibility calculation for collapsed outliner children
  const visibleBlocks: Array<{ block: NoteBlock; index: number; hasChildren: boolean }> = [];
  let hiddenAboveIndent: number | null = null;
  activeNote.blocks.forEach((block, index) => {
    if (hiddenAboveIndent !== null) {
      if (block.indent > hiddenAboveIndent) return;
      hiddenAboveIndent = null;
    }
    const next = activeNote.blocks[index + 1];
    const hasChildren = Boolean(next && next.indent > block.indent);
    if (block.collapsed && hasChildren) {
      hiddenAboveIndent = block.indent;
    }
    visibleBlocks.push({ block, index, hasChildren });
  });

  const openTabs = openTabIds
    .map((id) => notes.find((n) => n.id === id))
    .filter((n): n is VaultNote => Boolean(n));

  const renderBlockTextStyle = (type: BlockType) => {
    switch (type) {
      case 'h1':
        return 'font-editorial text-2xl font-semibold text-[#111827] dark:text-[#F8FAFC] pt-3';
      case 'h2':
        return 'font-editorial text-xl font-semibold text-[#111827] dark:text-[#F8FAFC] pt-2.5';
      case 'h3':
        return 'text-base font-semibold text-[#1F2937] dark:text-[#F1F5F9] pt-1.5';
      case 'quote':
        return 'font-editorial italic text-base text-[#374151] dark:text-[#CBD5E1] bg-[#F8F9FA] dark:bg-[#141820] border border-[#E2E5EA] dark:border-[#242A35] rounded-lg px-4 py-3';
      case 'callout':
        return 'text-sm text-[#1F2937] dark:text-[#E2E8F0] bg-[#F1F5F9] dark:bg-[#1A212D] border border-[#CBD5E1] dark:border-[#2E3A4D] rounded-lg px-4 py-3';
      case 'code':
        return 'font-mono text-xs text-[#1E293B] dark:text-[#E2E8F0] bg-[#F1F3F5] dark:bg-[#0D1117] border border-[#DDE1E7] dark:border-[#242A35] rounded-lg px-3.5 py-2.5 whitespace-pre-wrap';
      default:
        return `text-[15px] ${editorLineHeightClass} text-[#1F2937] dark:text-[#E2E8F0]`;
    }
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-[#11151C] overflow-hidden">
      {/* Multi-Tab Bar + Editor Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3 border-b border-[#E2E5EA] dark:border-[#242A35] bg-[#F6F7F8] dark:bg-[#141820] min-h-[40px]">
        <div className="flex items-center gap-1 overflow-x-auto py-1 min-w-0">
          {ed?.showTabs !== false ? (
            openTabs.map((tab) => {
              const isCurrent = tab.id === activeNote.id;
              return (
                <div
                  key={tab.id}
                  onContextMenu={(e) => {
                    e.stopPropagation();
                    openMenu(
                      e,
                      [
                        {
                          id: 'split',
                          label: 'Abrir ao lado (tela dividida)',
                          icon: <Columns2 className="w-3.5 h-3.5" />,
                          onSelect: () => onSetSplitNote(tab.id),
                        },
                        {
                          id: 'dup',
                          label: 'Duplicar nota',
                          icon: <Copy className="w-3.5 h-3.5" />,
                          onSelect: () => onDuplicateNote(tab.id),
                        },
                        {
                          id: 'md',
                          label: 'Exportar Markdown (.md)',
                          icon: <Download className="w-3.5 h-3.5" />,
                          onSelect: () => exportNoteMd(tab),
                        },
                        { type: 'divider', id: 'd1' },
                        {
                          id: 'close',
                          label: 'Fechar aba',
                          icon: <X className="w-3.5 h-3.5" />,
                          disabled: openTabs.length <= 1,
                          onSelect: () => onCloseTab(tab.id),
                        },
                        ...(openTabs.length > 1 && onCloseOtherTabs
                          ? [
                              {
                                id: 'close-others',
                                label: 'Fechar outras abas',
                                onSelect: () => onCloseOtherTabs(tab.id),
                              },
                            ]
                          : []),
                      ],
                      tab.title
                    );
                  }}
                  className={`group flex items-center gap-1.5 pl-3 pr-1.5 py-1 text-xs rounded-md border shrink-0 transition-colors ${
                    isCurrent
                      ? 'bg-white dark:bg-[#11151C] border-[#DDE1E7] dark:border-[#2A313D] text-[#111827] dark:text-[#F8FAFC] font-medium'
                      : 'border-transparent text-[#525B6B] dark:text-[#94A3B8] hover:bg-black/[0.04] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectNote(tab.id);
                      setEditingBlockId(null);
                      setConfirmDelete(false);
                    }}
                    className="max-w-[160px] truncate whitespace-nowrap"
                  >
                    {tab.title}
                  </button>
                  {openTabs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onCloseTab(tab.id)}
                      aria-label={`Fechar aba ${tab.title}`}
                      className="p-0.5 opacity-60 hover:opacity-100 rounded hover:bg-black/10 dark:hover:bg-white/10"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })
          ) : (
            <span className="px-2 text-xs font-medium text-[#111827] dark:text-[#F8FAFC] truncate max-w-[240px]">
              {activeNote.title}
            </span>
          )}
          <button
            type="button"
            onClick={onOpenNewNote}
            aria-label="Abrir nova nota"
            title="Nova nota"
            className="p-1 text-[#525B6B] hover:text-[#1D4ED8] dark:text-[#94A3B8] dark:hover:text-[#60A5FA] rounded shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mode & pane buttons */}
        <div className="flex items-center gap-1 shrink-0 py-1">
          <div className="hidden sm:flex items-center p-0.5 bg-[#E9ECEF] dark:bg-[#0E1116] rounded-md mr-1">
            <button
              type="button"
              title="Documento"
              aria-label="Modo documento"
              onClick={() => {
                setWordCraftMode(false);
                onUpdateNote(activeNote.id, (n) => ({ ...n, editorMode: 'documento' }));
              }}
              className={`p-1 rounded transition-colors ${
                !wordCraftMode && activeNote.editorMode === 'documento'
                  ? 'bg-white dark:bg-[#1E2430] text-[#111827] dark:text-white'
                  : 'text-[#525B6B] dark:text-[#94A3B8]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Tópicos"
              aria-label="Modo tópicos"
              onClick={() => {
                setWordCraftMode(false);
                onUpdateNote(activeNote.id, (n) => ({ ...n, editorMode: 'outliner' }));
              }}
              className={`p-1 rounded transition-colors ${
                !wordCraftMode && activeNote.editorMode === 'outliner'
                  ? 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink)]'
                  : 'text-[var(--cg-ink-muted)]'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Modo página (.docx)"
              aria-label="Modo página"
              aria-pressed={wordCraftMode}
              onClick={() => setWordCraftMode((v) => !v)}
              className={`p-1 rounded transition-colors ${
                wordCraftMode
                  ? 'bg-[var(--cg-surface-soft)] text-[var(--cg-accent-text)]'
                  : 'text-[var(--cg-ink-muted)]'
              }`}
            >
              <FileType2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {ed?.showSplitButton !== false && (
            <button
              type="button"
              onClick={() =>
                onSetSplitNote(
                  splitNote
                    ? null
                    : notes.find((n) => n.id !== activeNote.id)?.id || null
                )
              }
              aria-label="Alternar tela dividida"
              title="Tela dividida"
              className={`p-1.5 rounded-md transition-colors hidden md:inline-flex ${
                splitNote
                  ? 'bg-[#EEF2FF] text-[#1D4ED8] dark:bg-[#1E293B] dark:text-[#93C5FD]'
                  : 'text-[#525B6B] dark:text-[#94A3B8] hover:bg-black/[0.05] dark:hover:bg-white/[0.05]'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
            </button>
          )}

          {ed?.showFocusButton !== false && (
            <button
              type="button"
              onClick={onToggleFocus}
              aria-label={focusMode ? 'Sair do modo foco' : 'Ativar modo foco'}
              title="Modo foco"
              className={`p-1.5 rounded-md transition-colors ${
                focusMode
                  ? 'bg-[#EEF2FF] text-[#1D4ED8] dark:bg-[#1E293B] dark:text-[#93C5FD]'
                  : 'text-[#525B6B] dark:text-[#94A3B8] hover:bg-black/[0.05] dark:hover:bg-white/[0.05]'
              }`}
            >
              {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            aria-label="Alternar painel de conexões"
            title="Painel lateral (conexões, sumário e histórico)"
            className={`p-1.5 rounded-md transition-colors ${
              inspectorOpen && !focusMode
                ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'text-[var(--cg-ink-muted)] hover:bg-white/[0.05]'
            }`}
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Editor + Optional Split Pane + Contextual Right Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Primary Manuscript Pane */}
        {wordCraftMode ? (
          <WordCraftEditor
            title={activeNote.title}
            subtitle={`${entityLabel(activeNote.type)} · ${statusLabel(activeNote.properties.status)}`}
            blocks={activeNote.blocks}
            onChangeTitle={(next) =>
              onUpdateNote(activeNote.id, (n) => ({ ...n, title: next }))
            }
            onChangeBlocks={(next) =>
              onUpdateNote(activeNote.id, (n) => ({ ...n, blocks: next }))
            }
            onExportMd={() => exportNoteMd(activeNote)}
          />
        ) : (
        <div className="flex-1 overflow-y-auto px-6 md:px-12 py-8">
          <div className={`${editorMaxWidthClass} mx-auto space-y-5 pb-28`}>
            {/* Optional Uploaded Cover / Portrait */}
            {activeNote.coverImage && (
              <div className="relative rounded-xl overflow-hidden border border-[#E2E5EA] dark:border-[#242A35] max-h-56">
                <img
                  src={activeNote.coverImage}
                  alt={`Imagem de capa de ${activeNote.title}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-52 object-cover"
                />
                <button
                  type="button"
                  onClick={() => onUpdateNote(activeNote.id, (n) => ({ ...n, coverImage: undefined }))}
                  aria-label="Remover imagem de capa"
                  className="absolute top-2 right-2 px-2 py-1 text-xs bg-black/70 text-white rounded hover:bg-black"
                >
                  Remover imagem
                </button>
              </div>
            )}

            {/* Quiet Top Metadata Row + Consolidated Actions Menu */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--cg-ink-muted)]">
              <div className="flex items-center gap-2 flex-wrap">
                <span>{entityLabel(activeNote.type)}</span>
                <span aria-hidden="true" className="opacity-50">·</span>
                <span>{statusLabel(activeNote.properties.status)}</span>
                {ed?.showWordCount !== false && (
                  <>
                    <span aria-hidden="true" className="opacity-50">·</span>
                    <span className="font-mono tabular-nums">{wordCount} palavras</span>
                  </>
                )}
                {ed?.showBacklinks !== false && backlinks.length > 0 && (
                  <>
                    <span aria-hidden="true" className="opacity-50">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        setInspectorTab('conexoes');
                        setInspectorOpen(true);
                      }}
                      className="font-mono tabular-nums hover:text-[var(--cg-ink)] transition-colors"
                    >
                      {backlinks.length} {backlinks.length === 1 ? 'referência' : 'referências'}
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1">
                {ed?.showCoverButton !== false && (
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    className="hidden"
                  />
                )}
                {activeNote.pinned && (
                  <button
                    type="button"
                    onClick={() => onUpdateNote(activeNote.id, (n) => ({ ...n, pinned: false }))}
                    title="Desafixar do início"
                    aria-label="Desafixar nota"
                    className="p-1.5 rounded text-[var(--cg-accent-text)] hover:bg-[var(--cg-surface-soft)] transition-colors"
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                )}
                {confirmDelete && confirmDeletes ? (
                  <span className="inline-flex items-center gap-1.5 pl-1">
                    <span className="text-[11px] text-[var(--cg-ink-muted)]">Excluir?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        onDeleteNote(activeNote.id);
                      }}
                      className="px-2 py-0.5 text-[11px] font-medium bg-rose-600 hover:bg-rose-500 text-white rounded"
                    >
                      Sim
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-1.5 py-0.5 text-[11px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      Não
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    title="Mais ações da nota"
                    aria-label="Mais ações da nota"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const synthetic = {
                        ...e,
                        clientX: rect.right,
                        clientY: rect.bottom + 4,
                        preventDefault: () => {},
                        stopPropagation: () => {},
                      } as unknown as React.MouseEvent;
                      openMenu(
                        synthetic,
                        [
                          {
                            id: 'na_pin',
                            label: activeNote.pinned ? 'Desafixar do início' : 'Fixar no início',
                            icon: <Pin className="w-3.5 h-3.5" />,
                            active: Boolean(activeNote.pinned),
                            onSelect: () =>
                              onUpdateNote(activeNote.id, (n) => ({ ...n, pinned: !n.pinned })),
                          },
                          ...(ed?.showCoverButton !== false
                            ? [
                                {
                                  id: 'na_cover',
                                  label: activeNote.coverImage ? 'Trocar capa' : 'Adicionar capa',
                                  icon: <ImagePlus className="w-3.5 h-3.5" />,
                                  onSelect: () => fileInputRef.current?.click(),
                                },
                                {
                                  id: 'na_media',
                                  label: 'Capa via Pinterest / URL',
                                  icon: <Cloud className="w-3.5 h-3.5" />,
                                  onSelect: () => setMediaModalOpen(true),
                                },
                              ]
                            : []),
                          ...(activeNote.type === 'personagem' && onOpenAvatarStudio
                            ? [
                                {
                                  id: 'na_avatar',
                                  label: 'Editar avatar do personagem',
                                  icon: <Sparkles className="w-3.5 h-3.5" />,
                                  onSelect: onOpenAvatarStudio,
                                },
                              ]
                            : []),
                          { type: 'divider', id: 'na_d1' },
                          ...(ed?.showExportButton !== false
                            ? [
                                {
                                  id: 'na_md',
                                  label: 'Exportar Markdown (.md)',
                                  icon: <Download className="w-3.5 h-3.5" />,
                                  onSelect: handleExportMd,
                                },
                              ]
                            : []),
                          ...(ed?.showDuplicateButton !== false
                            ? [
                                {
                                  id: 'na_dup',
                                  label: 'Duplicar nota',
                                  icon: <Copy className="w-3.5 h-3.5" />,
                                  onSelect: () => onDuplicateNote(activeNote.id),
                                },
                              ]
                            : []),
                          { type: 'divider', id: 'na_d2' },
                          {
                            id: 'na_del',
                            label: 'Excluir nota',
                            icon: <Trash2 className="w-3.5 h-3.5" />,
                            danger: true,
                            onSelect: () => {
                              if (!confirmDeletes) onDeleteNote(activeNote.id);
                              else setConfirmDelete(true);
                            },
                          },
                        ],
                        activeNote.title
                      );
                    }}
                    className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition-colors"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Editable Display Title */}
            <input
              type="text"
              value={activeNote.title}
              aria-label="Título da nota"
              onChange={(e) =>
                onUpdateNote(activeNote.id, (n) => ({ ...n, title: e.target.value }))
              }
              placeholder="Título"
              className="w-full font-editorial text-3xl md:text-[2.25rem] leading-tight font-semibold tracking-tight text-[var(--cg-ink)] bg-transparent focus:outline-none"
            />

            {/* Editable One-Line Summary */}
            <input
              type="text"
              value={activeNote.summary}
              aria-label="Resumo breve da nota"
              onChange={(e) =>
                onUpdateNote(activeNote.id, (n) => ({ ...n, summary: e.target.value }))
              }
              placeholder="Adicionar um resumo..."
              className="w-full text-sm text-[var(--cg-ink-muted)] placeholder:text-[var(--cg-ink-muted)]/55 bg-transparent focus:outline-none"
            />

            {/* Collapsible Details (collapsed by default for clean writing) */}
            {ed?.showProperties !== false && (
            <div className="border-y border-[var(--cg-border)] py-2">
              <button
                type="button"
                onClick={() => setShowProps((v) => !v)}
                aria-expanded={showProps}
                className="w-full flex items-center justify-between gap-2 text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  {showProps ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>Detalhes</span>
                </span>
                {!showProps && (
                  <span className="text-[11px] truncate opacity-75">
                    {[
                      activeNote.properties.era,
                      activeNote.properties.ano !== undefined ? `Ano ${activeNote.properties.ano}` : '',
                      activeNote.properties.papel,
                      activeNote.supertags.length > 0 ? activeNote.supertags.join(', ') : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Tipo, era, tags'}
                  </span>
                )}
              </button>

              {showProps && (
                <div className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <label className="flex items-center justify-between gap-2 py-1 border-b border-[#F3F4F6] dark:border-[#1D232E]">
                    <span className="text-[#6B7280] dark:text-[#94A3B8]">Tipo</span>
                    <select
                      value={activeNote.type}
                      onChange={(e) =>
                        onUpdateNote(activeNote.id, (n) => ({
                          ...n,
                          type: e.target.value as EntityType,
                        }))
                      }
                      className="bg-transparent text-right font-medium text-[#111827] dark:text-[#F1F5F9] focus:outline-none"
                    >
                      {(Object.keys(ENTITY_TYPE_LABELS) as EntityType[]).map((t) => (
                        <option key={t} value={t} className="bg-white dark:bg-[#161B22]">
                          {entityLabel(t)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center justify-between gap-2 py-1 border-b border-[#F3F4F6] dark:border-[#1D232E]">
                    <span className="text-[#6B7280] dark:text-[#94A3B8]">Status</span>
                    <select
                      value={activeNote.properties.status}
                      onChange={(e) =>
                        onUpdateNote(activeNote.id, (n) => ({
                          ...n,
                          properties: {
                            ...n.properties,
                            status: e.target.value as EditorialStatus,
                          },
                        }))
                      }
                      className="bg-transparent text-right font-medium text-[#111827] dark:text-[#F1F5F9] focus:outline-none"
                    >
                      {(Object.keys(STATUS_LABELS) as EditorialStatus[]).map((st) => (
                        <option key={st} value={st} className="bg-white dark:bg-[#161B22]">
                          {statusLabel(st)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center justify-between gap-2 py-1 border-b border-[#F3F4F6] dark:border-[#1D232E]">
                    <span className="text-[#6B7280] dark:text-[#94A3B8]">Era</span>
                    <input
                      type="text"
                      value={activeNote.properties.era || ''}
                      onChange={(e) =>
                        onUpdateNote(activeNote.id, (n) => ({
                          ...n,
                          properties: { ...n.properties, era: e.target.value },
                        }))
                      }
                      placeholder="Ex.: Era das Marés"
                      className="bg-transparent text-right text-[#111827] dark:text-[#F1F5F9] focus:outline-none w-40"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 py-1 border-b border-[#F3F4F6] dark:border-[#1D232E]">
                    <span className="text-[#6B7280] dark:text-[#94A3B8]">Ano</span>
                    <input
                      type="number"
                      value={activeNote.properties.ano ?? ''}
                      onChange={(e) =>
                        onUpdateNote(activeNote.id, (n) => ({
                          ...n,
                          properties: {
                            ...n.properties,
                            ano: e.target.value === '' ? null : Number(e.target.value),
                          },
                        }))
                      }
                      placeholder="—"
                      className="bg-transparent text-right font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9] focus:outline-none w-24"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 py-1 border-b border-[#F3F4F6] dark:border-[#1D232E]">
                    <span className="text-[#6B7280] dark:text-[#94A3B8]">Papel / Função</span>
                    <input
                      type="text"
                      value={activeNote.properties.papel || ''}
                      onChange={(e) =>
                        onUpdateNote(activeNote.id, (n) => ({
                          ...n,
                          properties: { ...n.properties, papel: e.target.value },
                        }))
                      }
                      placeholder="Ex.: Protagonista"
                      className="bg-transparent text-right text-[#111827] dark:text-[#F1F5F9] focus:outline-none w-40"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 py-1 border-b border-[#F3F4F6] dark:border-[#1D232E]">
                    <span className="text-[#6B7280] dark:text-[#94A3B8]">Importância (1–5)</span>
                    <select
                      value={activeNote.properties.importancia ?? 3}
                      onChange={(e) =>
                        onUpdateNote(activeNote.id, (n) => ({
                          ...n,
                          properties: { ...n.properties, importancia: Number(e.target.value) },
                        }))
                      }
                      className="bg-transparent text-right font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9] focus:outline-none"
                    >
                      {[1, 2, 3, 4, 5].map((v) => (
                        <option key={v} value={v} className="bg-white dark:bg-[#161B22]">
                          {v} / 5
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Aliases */}
                  {ed?.showAliases !== false && (
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 py-1 border-b border-[#F3F4F6] dark:border-[#1D232E]">
                    <span className="text-[#6B7280] dark:text-[#94A3B8]">Aliases:</span>
                    {activeNote.aliases.map((al) => (
                      <span
                        key={al}
                        className="inline-flex items-center gap-1 text-[#374151] dark:text-[#CBD5E1]"
                      >
                        <span>{al}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateNote(activeNote.id, (n) => ({
                              ...n,
                              aliases: n.aliases.filter((x) => x !== al),
                            }))
                          }
                          aria-label={`Remover alias ${al}`}
                          className="text-[#9CA3AF] hover:text-[#B91C1C]"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={newAlias}
                      onChange={(e) => setNewAlias(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newAlias.trim()) {
                          e.preventDefault();
                          const val = newAlias.trim();
                          if (!activeNote.aliases.includes(val)) {
                            onUpdateNote(activeNote.id, (n) => ({
                              ...n,
                              aliases: [...n.aliases, val],
                            }));
                          }
                          setNewAlias('');
                        }
                      }}
                      placeholder="+ apelido (Enter)"
                      className="bg-transparent text-xs text-[#111827] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none w-32"
                    />
                  </div>
                  )}

                  {/* Tags */}
                  {ed?.showSupertags !== false && (
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
                    <span className="text-[var(--cg-ink-muted)]">Tags:</span>
                    {activeNote.supertags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#60A5FA] font-medium"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateNote(activeNote.id, (n) => ({
                              ...n,
                              supertags: n.supertags.filter((x) => x !== tag),
                            }))
                          }
                          aria-label={`Remover supertag ${tag}`}
                          className="text-[#9CA3AF] hover:text-[#B91C1C]"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newTag.trim()) {
                          e.preventDefault();
                          const val = newTag.trim().replace(/^#/, '');
                          if (val && !activeNote.supertags.includes(val)) {
                            onUpdateNote(activeNote.id, (n) => ({
                              ...n,
                              supertags: [...n.supertags, val],
                            }));
                          }
                          setNewTag('');
                        }
                      }}
                      placeholder="+ etiqueta (Enter)"
                      className="bg-transparent text-xs text-[#111827] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none w-32"
                    />
                  </div>
                  )}
                </div>
              )}
            </div>
            )}

            {/* Hybrid Blocks Area */}
            <div className="space-y-1.5 pt-1" data-testid="note-blocks-container">
              {visibleBlocks.map(({ block, index, hasChildren }) => {
                const isEditing = editingBlockId === block.id;
                const isOutlinerBullet =
                  activeNote.editorMode === 'outliner' || block.type === 'bullet';
                const indentPx = block.indent * 24;

                return (
                  <div
                    key={block.id}
                    id={`block-${block.id}`}
                    onContextMenu={(e) => {
                      e.stopPropagation();
                      const transformChoices: Array<{ type: BlockType; label: string }> = [
                        { type: 'paragraph', label: 'Parágrafo' },
                        { type: 'h1', label: 'Título 1' },
                        { type: 'h2', label: 'Título 2' },
                        { type: 'bullet', label: 'Lista' },
                        { type: 'task', label: 'Tarefa' },
                        { type: 'quote', label: 'Citação' },
                        { type: 'callout', label: 'Destaque' },
                      ];
                      openMenu(
                        e,
                        [
                          { type: 'label', id: 'lbl-tr', text: 'Transformar em' },
                          ...transformChoices.map((ch) => ({
                            id: `tr-${ch.type}`,
                            label: ch.label,
                            active: block.type === ch.type,
                            onSelect: () =>
                              updateBlock(block.id, {
                                type: ch.type,
                                checked: ch.type === 'task' ? Boolean(block.checked) : undefined,
                              }),
                          })),
                          { type: 'divider', id: 'd1' },
                          {
                            id: 'below',
                            label: 'Inserir bloco abaixo',
                            icon: <Plus className="w-3.5 h-3.5" />,
                            onSelect: () => addBlockAfter(index, 'paragraph', block.indent),
                          },
                          {
                            id: 'dup',
                            label: 'Duplicar bloco',
                            icon: <Copy className="w-3.5 h-3.5" />,
                            onSelect: () => duplicateBlock(index),
                          },
                          ...(block.content.trim().length > 0
                            ? [
                                {
                                  id: 'extract',
                                  label: 'Extrair para nova nota',
                                  icon: <FileOutput className="w-3.5 h-3.5" />,
                                  onSelect: () => extractBlockToNewNote(block),
                                },
                              ]
                            : []),
                          {
                            id: 'copy-ref',
                            label: 'Copiar ref ((id))',
                            icon: <Link2 className="w-3.5 h-3.5" />,
                            onSelect: () => {
                              void navigator.clipboard?.writeText(`((${block.id}))`);
                            },
                          },
                          { type: 'divider', id: 'd2' },
                          {
                            id: 'up',
                            label: 'Mover para cima',
                            icon: <ArrowUp className="w-3.5 h-3.5" />,
                            disabled: index === 0,
                            onSelect: () => moveBlock(index, -1),
                          },
                          {
                            id: 'down',
                            label: 'Mover para baixo',
                            icon: <ArrowDown className="w-3.5 h-3.5" />,
                            disabled: index === activeNote.blocks.length - 1,
                            onSelect: () => moveBlock(index, 1),
                          },
                          { type: 'divider', id: 'd3' },
                          {
                            id: 'del',
                            label: 'Excluir bloco',
                            icon: <Trash2 className="w-3.5 h-3.5" />,
                            danger: true,
                            onSelect: () => removeBlock(block.id),
                          },
                        ],
                        `Bloco #${index + 1}`
                      );
                    }}
                    className="group relative flex items-start gap-2 rounded-md hover:bg-[#F8F9FA]/70 dark:hover:bg-white/[0.02] px-1 -mx-1 py-0.5"
                    style={{ paddingLeft: `${indentPx + 4}px` }}
                  >
                    {/* Bullet threading guide lines */}
                    {block.indent > 0 &&
                      Array.from({ length: block.indent }).map((_, lvl) => (
                        <span
                          key={lvl}
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 w-px bg-[#E2E5EA] dark:bg-[#242A35]"
                          style={{ left: `${lvl * 24 + 12}px` }}
                        />
                      ))}

                    {/* Marker / collapse control */}
                    {block.type === 'task' ? (
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={Boolean(block.checked)}
                        aria-label={`Alternar tarefa ${block.content}`}
                        onClick={() => updateBlock(block.id, { checked: !block.checked })}
                        className={`mt-1.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          block.checked
                            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                            : 'border-[#9CA3AF] dark:border-[#4B5563] hover:border-[#1D4ED8]'
                        }`}
                      >
                        {block.checked && <Check className="w-3 h-3" />}
                      </button>
                    ) : block.type === 'numbered' ? (
                      <span className="mt-1 text-xs font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8] w-4 text-right shrink-0">
                        {index + 1}.
                      </span>
                    ) : isOutlinerBullet && block.type !== 'h1' && block.type !== 'h2' && block.type !== 'h3' && block.type !== 'divider' && block.type !== 'table' ? (
                      <button
                        type="button"
                        onClick={() =>
                          hasChildren && updateBlock(block.id, { collapsed: !block.collapsed })
                        }
                        aria-label={hasChildren ? 'Expandir ou recolher sub-itens' : 'Marcador de item'}
                        className={`mt-2 w-3.5 h-3.5 flex items-center justify-center shrink-0 rounded ${
                          hasChildren
                            ? 'text-[#374151] dark:text-[#CBD5E1] hover:bg-black/10 dark:hover:bg-white/10'
                            : 'cursor-default'
                        }`}
                      >
                        {hasChildren ? (
                          block.collapsed ? (
                            <ChevronRight className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#64748B] dark:bg-[#94A3B8]" />
                        )}
                      </button>
                    ) : null}

                    {/* Block Content */}
                    <div className="flex-1 min-w-0 relative">
                      {block.type === 'divider' ? (
                        <div className="py-3">
                          <hr className="border-[#E2E5EA] dark:border-[#2A313D]" />
                        </div>
                      ) : block.type === 'table' ? (
                        <div className="my-2 overflow-x-auto border border-[#E2E5EA] dark:border-[#2A313D] rounded-lg">
                          <table className="w-full text-xs border-collapse">
                            <tbody>
                              {(block.tableData || [['Col 1', 'Col 2']]).map((row, rIdx) => (
                                <tr
                                  key={rIdx}
                                  className={
                                    rIdx === 0
                                      ? 'bg-[#F6F7F8] dark:bg-[#171C24] font-semibold'
                                      : 'border-t border-[#E9ECEF] dark:border-[#232936]'
                                  }
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="p-0 border-r last:border-r-0 border-[#E9ECEF] dark:border-[#232936]"
                                    >
                                      <input
                                        type="text"
                                        value={cell}
                                        aria-label={`Célula linha ${rIdx + 1} coluna ${cIdx + 1}`}
                                        onChange={(e) => {
                                          const next = (block.tableData || []).map((r, ri) =>
                                            ri === rIdx
                                              ? r.map((c, ci) => (ci === cIdx ? e.target.value : c))
                                              : r
                                          );
                                          updateBlock(block.id, { tableData: next });
                                        }}
                                        className="w-full px-2.5 py-1.5 bg-transparent text-[#111827] dark:text-[#F1F5F9] focus:outline-none focus:bg-[#EFF6FF] dark:focus:bg-[#1E293B]"
                                      />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className="flex items-center gap-3 px-2.5 py-1.5 border-t border-[#E9ECEF] dark:border-[#232936] text-[11px] text-[#525B6B] dark:text-[#94A3B8]">
                            <button
                              type="button"
                              onClick={() => {
                                const cols = block.tableData?.[0]?.length || 2;
                                updateBlock(block.id, {
                                  tableData: [...(block.tableData || []), Array(cols).fill('')],
                                });
                              }}
                              className="hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
                            >
                              + Linha
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateBlock(block.id, {
                                  tableData: (block.tableData || [['Col 1']]).map((r, i) => [
                                    ...r,
                                    i === 0 ? `Coluna ${r.length + 1}` : '',
                                  ]),
                                });
                              }}
                              className="hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
                            >
                              + Coluna
                            </button>
                          </div>
                        </div>
                      ) : isEditing ? (
                        <textarea
                          autoFocus
                          spellCheck={spellCheck}
                          rows={
                            block.type === 'code'
                              ? Math.max(3, block.content.split('\n').length)
                              : Math.max(1, Math.ceil((block.content.length + 1) / 72))
                          }
                          value={block.content}
                          onChange={(e) => handleBlockTextChange(block, e.target.value)}
                          onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                          onBlur={() => {
                            setTimeout(() => {
                              setEditingBlockId((cur) => (cur === block.id ? null : cur));
                              setSlashBlockId((cur) => (cur === block.id ? null : cur));
                              setWikiSuggest((cur) => (cur?.blockId === block.id ? null : cur));
                            }, 160);
                          }}
                          placeholder="Escreva..."
                          className={`w-full bg-transparent resize-none focus:outline-none ${renderBlockTextStyle(
                            block.type
                          )} ${block.type === 'task' && block.checked ? 'line-through opacity-60' : ''}`}
                        />
                      ) : (
                        <div
                          role="textbox"
                          tabIndex={0}
                          aria-label={`Bloco ${index + 1}: ${block.content || 'vazio'}`}
                          onClick={() => setEditingBlockId(block.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setEditingBlockId(block.id);
                            }
                          }}
                          className={`min-h-[26px] cursor-text ${renderBlockTextStyle(block.type)} ${
                            block.type === 'task' && block.checked ? 'line-through opacity-60' : ''
                          }`}
                        >
                          {block.content ? (
                            renderRichInline(
                              block.content,
                              notes,
                              openOrCreateWikilink,
                              (note, target) =>
                                ed?.enableHoverPreview !== false &&
                                setHoverPreview(target ? { note, target } : null)
                            )
                          ) : (
                            <span className="text-[#4B5563] text-sm">…</span>
                          )}
                        </div>
                      )}

                      {/* Slash command floating menu */}
                      {slashBlockId === block.id && (
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          className="absolute left-0 top-full mt-1 z-30 w-64 max-h-64 overflow-y-auto bg-white dark:bg-[#161B22] border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg shadow-xl py-1"
                        >
                          <div className="px-3 py-1 text-[11px] font-medium text-[#6B7280]">
                            Inserir tipo de bloco
                          </div>
                          {SLASH_OPTIONS.map((opt) => (
                            <button
                              key={opt.type}
                              type="button"
                              onClick={() => applySlashType(block.id, opt.type)}
                              className="w-full flex items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-[#EEF2FF] dark:hover:bg-[#1E293B]"
                            >
                              <span className="font-medium text-[#111827] dark:text-[#F1F5F9]">
                                {opt.label}
                              </span>
                              <span className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                                {opt.hint}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* [[Wikilink]] autocomplete menu */}
                      {wikiSuggest?.blockId === block.id && (
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          className="absolute left-0 top-full mt-1 z-30 w-72 bg-white dark:bg-[#161B22] border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg shadow-xl py-1"
                        >
                          <div className="px-3 py-1 text-[11px] font-medium text-[#6B7280]">
                            Vincular nota existente
                          </div>
                          {wikiCandidates.map((cand) => (
                            <button
                              key={cand.id}
                              type="button"
                              onClick={() => insertWikiCandidate(block, cand.title)}
                              className="w-full flex items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-[#EEF2FF] dark:hover:bg-[#1E293B]"
                            >
                              <span className="font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
                                {cand.title}
                              </span>
                              <span className="text-[11px] text-[#6B7280] shrink-0 ml-2">
                                {ENTITY_TYPE_LABELS[cand.type]}
                              </span>
                            </button>
                          ))}
                          {wikiSuggest.query.trim() && (
                            <button
                              type="button"
                              onClick={() => {
                                const t = wikiSuggest.query.trim();
                                onCreateLinkedNote(t);
                                insertWikiCandidate(block, t);
                              }}
                              className="w-full text-left px-3 py-1.5 text-xs text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#EEF2FF] dark:hover:bg-[#1E293B] border-t border-[#E9ECEF] dark:border-[#242A35] mt-1"
                            >
                              + Criar e vincular “{wikiSuggest.query.trim()}”
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Subtle per-block hover actions */}
                    <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 shrink-0 pt-1 transition-opacity">
                      <button
                        type="button"
                        onClick={() => moveBlock(index, -1)}
                        disabled={index === 0}
                        aria-label="Mover bloco para cima"
                        className="p-0.5 text-[#6B7280] hover:text-[#111827] dark:hover:text-white disabled:opacity-25"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(index, 1)}
                        disabled={index === activeNote.blocks.length - 1}
                        aria-label="Mover bloco para baixo"
                        className="p-0.5 text-[#6B7280] hover:text-[#111827] dark:hover:text-white disabled:opacity-25"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      {block.content.trim().length > 10 && (
                        <button
                          type="button"
                          onClick={() => extractBlockToNewNote(block)}
                          title="Extrair bloco para nova nota"
                          aria-label="Extrair bloco para nova nota"
                          className="p-0.5 text-[#6B7280] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
                        >
                          <FileOutput className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeBlock(block.id)}
                        aria-label="Excluir bloco"
                        className="p-0.5 text-[#6B7280] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Quick append bar */}
              <div className="pt-4 flex flex-wrap items-center gap-1 text-xs">
                <button
                  type="button"
                  title="Parágrafo"
                  aria-label="Adicionar parágrafo"
                  onClick={() => addBlockAfter(activeNote.blocks.length - 1, 'paragraph')}
                  className="p-1.5 text-[#525B6B] dark:text-[#94A3B8] border border-dashed border-[#D1D5DB] dark:border-[#2F3746] rounded-md hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Subtítulo"
                  aria-label="Adicionar subtítulo"
                  onClick={() => addBlockAfter(activeNote.blocks.length - 1, 'h2')}
                  className="p-1.5 text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] hover:text-white rounded-md transition-colors"
                >
                  <Heading2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Lista"
                  aria-label="Adicionar lista"
                  onClick={() => addBlockAfter(activeNote.blocks.length - 1, 'bullet')}
                  className="p-1.5 text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] hover:text-white rounded-md transition-colors"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Tarefa"
                  aria-label="Adicionar tarefa"
                  onClick={() => addBlockAfter(activeNote.blocks.length - 1, 'task')}
                  className="p-1.5 text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] hover:text-white rounded-md transition-colors"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Tabela"
                  aria-label="Adicionar tabela"
                  onClick={() => addBlockAfter(activeNote.blocks.length - 1, 'table')}
                  className="p-1.5 text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] hover:text-white rounded-md transition-colors"
                >
                  <Table2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Destaque"
                  aria-label="Adicionar destaque"
                  onClick={() => addBlockAfter(activeNote.blocks.length - 1, 'callout')}
                  className="p-1.5 text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] hover:text-white rounded-md transition-colors"
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Floating Hover Preview Card */}
        {hoverPreview && ed?.enableHoverPreview !== false && (
          <div className="pointer-events-none fixed bottom-5 right-8 z-40 w-72 p-4 bg-white dark:bg-[#161B22] border border-[#DDE1E7] dark:border-[#2A313D] rounded-xl shadow-xl space-y-1.5">
            {hoverPreview.note ? (
              <>
                <div className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
                  {entityLabel(hoverPreview.note.type)} ·{' '}
                  {statusLabel(hoverPreview.note.properties.status)}
                </div>
                <div className="font-editorial text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                  {hoverPreview.note.title}
                </div>
                <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1] line-clamp-3 leading-relaxed">
                  {hoverPreview.note.summary ||
                    hoverPreview.note.blocks[0]?.content ||
                    'Nota sem conteúdo.'}
                </p>
              </>
            ) : (
              <>
                <div className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">
                  Link ainda não criado
                </div>
                <p className="text-xs text-[#525B6B] dark:text-[#94A3B8]">
                  Clique para criar automaticamente a nota “{hoverPreview.target}”.
                </p>
              </>
            )}
          </div>
        )}

        {/* Secondary Split-Screen Reference Pane */}
        {splitNote && !focusMode && (
          <div className="hidden md:flex flex-col w-[38%] min-w-[290px] border-l border-[#E2E5EA] dark:border-[#242A35] bg-[#FAFBFB] dark:bg-[#0F131A]">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#E2E5EA] dark:border-[#242A35]">
              <select
                value={splitNote.id}
                aria-label="Escolher nota no painel dividido"
                onChange={(e) => onSetSplitNote(e.target.value)}
                className="flex-1 min-w-0 bg-transparent text-xs font-medium text-[#111827] dark:text-[#F1F5F9] focus:outline-none truncate"
              >
                {notes.map((n) => (
                  <option key={n.id} value={n.id} className="bg-white dark:bg-[#161B22]">
                    {n.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onSelectNote(splitNote.id)}
                className="text-[11px] text-[#1D4ED8] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
              >
                Editar aqui
              </button>
              <button
                type="button"
                onClick={() => onSetSplitNote(null)}
                aria-label="Fechar tela dividida"
                className="p-1 text-[#6B7280] hover:text-[#111827] dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
              <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
                {ENTITY_TYPE_LABELS[splitNote.type]} · {STATUS_LABELS[splitNote.properties.status]}
              </div>
              <h2 className="font-editorial text-2xl font-semibold text-[#111827] dark:text-[#F8FAFC]">
                {splitNote.title}
              </h2>
              {splitNote.summary && (
                <p className="text-sm text-[#525B6B] dark:text-[#94A3B8]">{splitNote.summary}</p>
              )}
              <div className="space-y-2.5 pt-2">
                {splitNote.blocks.map((b) => (
                  <div key={b.id} className={renderBlockTextStyle(b.type)}>
                    {renderRichInline(b.content, notes, openOrCreateWikilink, () => {})}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Right Contextual Inspector */}
        {inspectorOpen && !focusMode && (
          <aside
            aria-label="Inspetor da nota"
            className="hidden xl:flex flex-col w-[304px] shrink-0 border-l border-[#E2E5EA] dark:border-[#242A35] bg-[#FAFBFB] dark:bg-[#131720]"
          >
            <div className="flex items-center border-b border-[#E2E5EA] dark:border-[#242A35] px-2 pt-2 gap-1">
              {availableInspectorTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setInspectorTab(t.id)}
                  className={`flex-1 pb-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                    effectiveInspectorTab === t.id
                      ? 'border-[#1D4ED8] dark:border-[#60A5FA] text-[#111827] dark:text-[#F8FAFC]'
                      : 'border-transparent text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {effectiveInspectorTab === 'conexoes' && (
                <>
                  {/* Local Graph */}
                  {ed?.showLocalGraph !== false && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
                        Grafo local
                      </span>
                      <label className="flex items-center gap-1.5 text-[11px] text-[var(--cg-ink-muted)]">
                        <span className="font-mono tabular-nums">Raio {graphDepth}</span>
                        <input
                          type="range"
                          min={1}
                          max={3}
                          value={graphDepth}
                          onChange={(e) => setGraphDepth(Number(e.target.value))}
                          aria-label="Distância do grafo local"
                          className="w-14 accent-[var(--cg-accent)]"
                        />
                      </label>
                    </div>
                    <LocalGraphSvg
                      centerId={activeNote.id}
                      notes={notes}
                      depth={graphDepth}
                      onSelectNote={(id) => onSelectNote(id)}
                    />
                  </div>
                  )}

                  {/* Backlinks */}
                  {ed?.showBacklinks !== false && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--cg-ink)]">
                        Referências
                      </span>
                      <span className="font-mono tabular-nums text-[var(--cg-ink-muted)]">
                        {backlinks.length}
                      </span>
                    </div>
                    {backlinks.length === 0 ? (
                      <div className="text-xs text-[var(--cg-ink-muted)]">Nenhuma nota cita esta ainda.</div>
                    ) : (
                      <div className="space-y-2">
                        {backlinks.map((bl) => (
                          <button
                            key={`${bl.sourceNote.id}_${bl.blockId}`}
                            type="button"
                            onClick={() => onSelectNote(bl.sourceNote.id)}
                            className="w-full text-left p-2.5 bg-white dark:bg-[#171C26] border border-[#E2E5EA] dark:border-[#242A35] rounded-lg hover:border-[#1D4ED8]/50 transition-colors space-y-1"
                          >
                            <div className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] truncate">
                              {bl.sourceNote.title}
                            </div>
                            <p className="text-[11px] text-[#525B6B] dark:text-[#94A3B8] line-clamp-2 leading-relaxed">
                              {bl.snippet}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  )}

                  {/* Unlinked Mentions */}
                  {ed?.showUnlinkedMentions !== false && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
                        Menções não ligadas
                      </span>
                      <span className="font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8]">
                        {unlinkedMentions.length}
                      </span>
                    </div>
                    {unlinkedMentions.length === 0 ? (
                      <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">—</div>
                    ) : (
                      <div className="space-y-2">
                        {unlinkedMentions.map((um) => (
                          <div
                            key={`${um.sourceNote.id}_${um.blockId}`}
                            className="p-2.5 bg-white dark:bg-[#171C26] border border-[#E2E5EA] dark:border-[#242A35] rounded-lg space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectNote(um.sourceNote.id)}
                                className="text-xs font-medium text-[#111827] dark:text-[#F1F5F9] hover:underline truncate"
                              >
                                {um.sourceNote.title}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onLinkUnlinkedMention(
                                    um.sourceNote.id,
                                    um.blockId,
                                    um.matchedTerm,
                                    activeNote.title
                                  )
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline shrink-0"
                              >
                                <Link2 className="w-3 h-3" />
                                Vincular
                              </button>
                            </div>
                            <p className="text-[11px] text-[#525B6B] dark:text-[#94A3B8] line-clamp-2">
                              {um.snippet}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  )}
                </>
              )}

              {effectiveInspectorTab === 'sumario' && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Estrutura de títulos
                  </div>
                  {headings.length === 0 ? (
                    <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">—</div>
                  ) : (
                    <div className="space-y-1">
                      {headings.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            document
                              .getElementById(`block-${h.id}`)
                              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          className={`block w-full text-left text-xs py-1 text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] truncate ${
                            h.type === 'h2' ? 'pl-2' : h.type === 'h3' ? 'pl-5' : 'font-medium'
                          }`}
                        >
                          {h.content || 'Título sem texto'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {effectiveInspectorTab === 'historico' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                      <History className="w-3.5 h-3.5" />
                      Versões
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={snapshotLabel}
                        onChange={(e) => setSnapshotLabel(e.target.value)}
                        placeholder="Rótulo..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-md bg-white dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      />
                      <button
                        type="button"
                        title="Salvar versão"
                        aria-label="Salvar instantâneo da nota"
                        onClick={() => {
                          onSaveSnapshot(activeNote.id, snapshotLabel.trim() || undefined);
                          setSnapshotLabel('');
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {activeNote.snapshots.length === 0 ? (
                    <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">—</div>
                  ) : (
                    <div className="space-y-2">
                      {activeNote.snapshots.map((snap) => (
                        <div
                          key={snap.id}
                          className="p-3 bg-white dark:bg-[#171C26] border border-[#E2E5EA] dark:border-[#242A35] rounded-lg space-y-1.5"
                        >
                          <div className="text-xs font-medium text-[#111827] dark:text-[#F1F5F9]">
                            {snap.label}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8]">
                            {formatShortDatePt(snap.savedAt)} · {snap.blocks.length} blocos
                          </div>
                          <button
                            type="button"
                            onClick={() => onRestoreSnapshot(activeNote.id, snap.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline pt-0.5"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Restaurar versão
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      <MediaImportModal
        open={mediaModalOpen}
        onClose={() => setMediaModalOpen(false)}
        title="Capa via Pinterest / URL"
        onImport={(items) => {
          const first = items[0];
          if (!first) return;
          onUpdateNote(activeNote.id, (n) => ({ ...n, coverImage: first.dataUrl }));
        }}
      />
    </div>
  );
}
