import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  Code,
  FileCode2,
  FileDown,
  FileText,
  Focus,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  LayoutTemplate,
  Lightbulb,
  Link2,
  List,
  ListOrdered,
  MapPin,
  MessageSquare,
  Minus,
  Printer,
  Quote,
  Replace,
  Reply,
  Search,
  Sparkles,
  Table2,
  Target,
  Trash2,
  Underline,
  Upload,
  User,
  X,
} from 'lucide-react';
import type { BlockType, DocComment, DocCommentReply, NoteBlock } from '../../types/vault';
import {
  resolveWikiLinkSuggestions,
  type CrossModuleAssetRef,
} from '../../services/crossModuleService';
import {
  buildWordDocumentHtml,
  computeDocumentStats,
  exportBlocksToDocxBlob,
} from '../../utils/craftLogic';
import {
  blocksToEditorHtml,
  parseDomContainerToBlocks,
} from '../../utils/literaryLogic';
import { triggerBlobDownload } from '../../store/blobDb';
import { triggerFileDownload } from '../../store/vaultDb';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu, type ContextMenuEntry } from '../ContextMenu';
import { AccessibleTooltip } from '../ui';

interface WordCraftEditorProps {
  noteId?: string;
  title: string;
  subtitle?: string;
  blocks: NoteBlock[];
  comments?: DocComment[];
  onChangeTitle: (next: string) => void;
  onChangeBlocks: (next: NoteBlock[]) => void;
  onChangeComments?: (next: DocComment[]) => void;
  onExportMd?: () => void;
  onOpenCompiler?: () => void;
  onExitWordCraft?: () => void;
  onNotify?: (msg: string) => void;
  wikiAssets?: CrossModuleAssetRef[];
  onFocusModeChange?: (active: boolean) => void;
}

type TextAlign = 'left' | 'center' | 'right';
type PageWidth = 'a4' | 'largo' | 'estreito';

interface SlashCommandItem {
  type: BlockType;
  label: string;
  shortcut?: string;
  keywords: string;
  icon: typeof FileText;
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  { type: 'paragraph', label: 'Parágrafo', keywords: 'texto paragrafo p', icon: FileText },
  { type: 'h1', label: 'Título 1', shortcut: '# ', keywords: 'h1 titulo 1 heading', icon: Heading1 },
  { type: 'h2', label: 'Título 2', shortcut: '## ', keywords: 'h2 titulo 2 subtitulo', icon: Heading2 },
  { type: 'h3', label: 'Título 3', shortcut: '### ', keywords: 'h3 titulo 3', icon: Heading3 },
  { type: 'bullet', label: 'Lista', shortcut: '- ', keywords: 'lista bullet topicos', icon: List },
  { type: 'numbered', label: 'Numerada', keywords: 'numerada ordenada lista', icon: ListOrdered },
  { type: 'task', label: 'Checklist', shortcut: '[] ', keywords: 'tarefa todo checklist', icon: CheckSquare },
  { type: 'quote', label: 'Citação', shortcut: '> ', keywords: 'citacao quote epigrafe', icon: Quote },
  { type: 'callout', label: 'Destaque', keywords: 'callout destaque aviso nota', icon: Lightbulb },
  { type: 'code', label: 'Código', keywords: 'codigo code mono', icon: Code },
  { type: 'table', label: 'Tabela', keywords: 'tabela table grade', icon: Table2 },
  { type: 'divider', label: 'Divisor', keywords: 'divisor linha hr', icon: Minus },
];

const EDITORIAL_TEMPLATES: Array<{
  id: string;
  label: string;
  defaultTitle: string;
  buildBlocks: () => NoteBlock[];
}> = [
  {
    id: 'book-chapter',
    label: 'Capítulo de Livro',
    defaultTitle: 'Capítulo 1 — Título provisório',
    buildBlocks: () => [
      { id: generateId('blk'), type: 'callout', content: 'Objetivo do capítulo: apresentar o conflito central e mover o arco emocional.', indent: 0 },
      { id: generateId('blk'), type: 'h2', content: 'Cena de Abertura', indent: 0 },
      { id: generateId('blk'), type: 'paragraph', content: 'Estabeleça atmosfera, ponto de vista e o detalhe sensorial que ancora o leitor.', indent: 0 },
      { id: generateId('blk'), type: 'h2', content: 'Desenvolvimento e Tensão', indent: 0 },
      { id: generateId('blk'), type: 'paragraph', content: 'Confronto de interesses, diálogo com subtexto ou descoberta que altera os planos.', indent: 0 },
      { id: generateId('blk'), type: 'h2', content: 'Gancho Final', indent: 0 },
      { id: generateId('blk'), type: 'quote', content: 'Uma imagem ou decisão final que puxe o leitor para o próximo capítulo.', indent: 0 },
    ],
  },
  {
    id: 'scene-script',
    label: 'Cena / Roteiro',
    defaultTitle: 'Cena 01 — INT. ESTÚDIO — NOITE',
    buildBlocks: () => [
      { id: generateId('blk'), type: 'callout', content: 'Beats da cena: entrada tardia, virada de poder, saída antecipada.', indent: 0 },
      { id: generateId('blk'), type: 'h2', content: 'INT. LOCAL DA CENA — NOITE', indent: 0 },
      { id: generateId('blk'), type: 'paragraph', content: 'Descrição objetiva da luz, som ambiente e movimentação inicial em tela.', indent: 0 },
      { id: generateId('blk'), type: 'quote', content: 'PERSONAGEM A: "Você sabia o tempo todo que a porta não estava trancada."', indent: 0 },
    ],
  },
  {
    id: 'research-note',
    label: 'Nota de Pesquisa',
    defaultTitle: 'Pesquisa — Tema Central',
    buildBlocks: () => [
      { id: generateId('blk'), type: 'callout', content: 'Pergunta de pesquisa: qual hipótese ou problema esta nota busca responder?', indent: 0 },
      { id: generateId('blk'), type: 'h2', content: 'Achados Principais', indent: 0 },
      { id: generateId('blk'), type: 'bullet', content: 'Evidência 1 — contexto histórico ou técnico', indent: 0 },
      { id: generateId('blk'), type: 'bullet', content: 'Evidência 2 — contraponto ou nuance relevante', indent: 0 },
      { id: generateId('blk'), type: 'quote', content: '"Citação direta de referência com página e autor."', indent: 0 },
    ],
  },
];

const WORD_GOAL_STORAGE_KEY = 'odira_wordcraft_daily_goal';

function normalizeSearchStr(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function findAncestorBlockEl(node: Node | null, root: HTMLElement | null): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur.nodeType === 1) {
      const el = cur as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (
        el.hasAttribute('data-block-type') ||
        ['p', 'h1', 'h2', 'h3', 'blockquote', 'li', 'pre', 'div', 'table', 'hr'].includes(tag)
      ) {
        if (tag === 'div' && el === root) return null;
        return el;
      }
    }
    cur = cur.parentNode;
  }
  return null;
}

export function WordCraftEditor({
  noteId = 'default',
  title,
  subtitle,
  blocks,
  comments: externalComments,
  onChangeTitle,
  onChangeBlocks,
  onChangeComments,
  onExportMd,
  onOpenCompiler,
  onExitWordCraft,
  onNotify,
  wikiAssets = [],
  onFocusModeChange,
}: WordCraftEditorProps) {
  const { openMenu } = useContextMenu();
  const editorSurfaceRef = useRef<HTMLDivElement | null>(null);
  const paperScrollRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedBlocksRef = useRef<NoteBlock[] | null>(null);
  const lastNoteIdRef = useRef<string>(noteId);
  const blocksRef = useRef<NoteBlock[]>(blocks);
  blocksRef.current = blocks;

  const [pageWidth, setPageWidth] = useState<PageWidth>('a4');
  const [fontMode, setFontMode] = useState<'sans' | 'serif' | 'mono'>('serif');
  const [fontSizePx, setFontSizePx] = useState(16);
  const [focusMode, setFocusMode] = useState(false);

  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  // Marginal Comments state
  const [localComments, setLocalComments] = useState<DocComment[]>([]);
  const comments = externalComments ?? localComments;
  const setComments = useCallback(
    (next: DocComment[]) => {
      if (onChangeComments) onChangeComments(next);
      else setLocalComments(next);
    },
    [onChangeComments]
  );
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentFilter, setCommentFilter] = useState<'all' | 'open' | 'resolved'>('open');
  const [draftCommentQuote, setDraftCommentQuote] = useState('');
  const [draftCommentBlockId, setDraftCommentBlockId] = useState<string | undefined>(undefined);
  const [draftCommentText, setDraftCommentText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Floating selection action bar ("Comentar trecho" + quick formatting)
  const [selectionBar, setSelectionBar] = useState<{
    top: number;
    left: number;
    quote: string;
    blockId?: string;
  } | null>(null);

  // Popover menus anchored to caret
  const [wikiMenu, setWikiMenu] = useState<{
    query: string;
    top: number;
    left: number;
    textNode: Text;
    startOffset: number;
    endOffset: number;
  } | null>(null);
  const [wikiIndex, setWikiIndex] = useState(0);

  const [slashMenu, setSlashMenu] = useState<{
    query: string;
    top: number;
    left: number;
    blockEl: HTMLElement;
  } | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);

  const [dailyWordGoal, setDailyWordGoal] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem(WORD_GOAL_STORAGE_KEY);
      const parsed = saved ? Number.parseInt(saved, 10) : 500;
      return Number.isFinite(parsed) && parsed >= 50 ? parsed : 500;
    } catch {
      return 500;
    }
  });
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(() => String(dailyWordGoal));

  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Sync HTML into contentEditable ONLY when switching notes or external blocks change
  const forceSyncDomFromBlocks = useCallback((sourceBlocks: NoteBlock[]) => {
    const el = editorSurfaceRef.current;
    if (!el) return;
    el.innerHTML = blocksToEditorHtml(sourceBlocks);
  }, []);

  useEffect(() => {
    const switchingNote = lastNoteIdRef.current !== noteId;
    const isSelfEmission = lastEmittedBlocksRef.current === blocks;
    if (switchingNote || !isSelfEmission) {
      lastNoteIdRef.current = noteId;
      forceSyncDomFromBlocks(blocks);
      setWikiMenu(null);
      setSlashMenu(null);
      setSelectionBar(null);
    }
  }, [noteId, blocks, forceSyncDomFromBlocks]);

  const emitBlocksFromDom = useCallback(() => {
    const el = editorSurfaceRef.current;
    if (!el) return;
    const parsed = parseDomContainerToBlocks(el, () => generateId('blk'), blocksRef.current);
    lastEmittedBlocksRef.current = parsed;
    onChangeBlocks(parsed);
  }, [onChangeBlocks]);

  useEffect(() => {
    onFocusModeChange?.(focusMode);
  }, [focusMode, onFocusModeChange]);

  const stats = useMemo(() => computeDocumentStats(title, blocks), [title, blocks]);
  const goalPct = useMemo(
    () => Math.min(100, Math.round((stats.words / Math.max(1, dailyWordGoal)) * 100)),
    [stats.words, dailyWordGoal]
  );

  const headings = useMemo(
    () => blocks.filter((b) => b.type === 'h1' || b.type === 'h2' || b.type === 'h3'),
    [blocks]
  );

  const wikiSuggestions = useMemo(
    () => (wikiMenu ? resolveWikiLinkSuggestions(wikiMenu.query, wikiAssets, 8) : []),
    [wikiMenu, wikiAssets]
  );

  const slashResults = useMemo(() => {
    if (!slashMenu) return [];
    const q = normalizeSearchStr(slashMenu.query.trim());
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (c) => normalizeSearchStr(c.label).includes(q) || normalizeSearchStr(c.keywords).includes(q)
    );
  }, [slashMenu]);

  const filteredComments = useMemo(() => {
    if (commentFilter === 'open') return comments.filter((c) => !c.resolved);
    if (commentFilter === 'resolved') return comments.filter((c) => Boolean(c.resolved));
    return comments;
  }, [comments, commentFilter]);

  const openCommentsCount = useMemo(() => comments.filter((c) => !c.resolved).length, [comments]);

  const getRelativeCaretCoords = (range: Range): { top: number; left: number } => {
    const paper = paperScrollRef.current;
    const rect = range.getBoundingClientRect();
    const fallbackRect = editorSurfaceRef.current?.getBoundingClientRect();
    const baseRect = paper?.getBoundingClientRect();
    const r = rect.width || rect.height ? rect : fallbackRect;
    if (!r || !baseRect) return { top: 80, left: 60 };
    return {
      top: r.bottom - baseRect.top + (paper?.scrollTop || 0) + 6,
      left: Math.max(16, Math.min(r.left - baseRect.left, baseRect.width - 260)),
    };
  };

  const inspectCaretAndSelection = useCallback(() => {
    const surface = editorSurfaceRef.current;
    const sel = window.getSelection();
    if (!surface || !sel || sel.rangeCount === 0) {
      setSelectionBar(null);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!surface.contains(range.commonAncestorContainer)) {
      setSelectionBar(null);
      return;
    }

    // 1. Floating comment bar when user highlights text
    if (!sel.isCollapsed) {
      const text = sel.toString().trim();
      if (text.length >= 2) {
        const blockEl = findAncestorBlockEl(range.startContainer, surface);
        const blockId = blockEl?.getAttribute('data-block-id') || undefined;
        const rect = range.getBoundingClientRect();
        const paper = paperScrollRef.current;
        const paperRect = paper?.getBoundingClientRect();
        if (paperRect) {
          setSelectionBar({
            top: Math.max(8, rect.top - paperRect.top + (paper?.scrollTop || 0) - 42),
            left: Math.max(16, Math.min(rect.left - paperRect.left, paperRect.width - 240)),
            quote: text.slice(0, 220),
            blockId,
          });
        }
      } else {
        setSelectionBar(null);
      }
      setWikiMenu(null);
      return;
    }

    setSelectionBar(null);

    // 2. Detect [[wiki-link]] or /slash command before collapsed caret
    const anchor = range.startContainer;
    if (anchor.nodeType === 3) {
      const txtNode = anchor as Text;
      const before = (txtNode.textContent || '').slice(0, range.startOffset);
      const wikiMatch = before.match(/\[\[([^[\]\n]{0,44})$/);
      if (wikiMatch) {
        const coords = getRelativeCaretCoords(range);
        setWikiMenu({
          query: wikiMatch[1],
          top: coords.top,
          left: coords.left,
          textNode: txtNode,
          startOffset: range.startOffset - wikiMatch[0].length,
          endOffset: range.startOffset,
        });
        setWikiIndex(0);
        setSlashMenu(null);
        return;
      }
    }
    setWikiMenu(null);

    const blockEl = findAncestorBlockEl(range.startContainer, surface);
    if (blockEl && blockEl.tagName.toLowerCase() !== 'pre') {
      const blockText = (blockEl.textContent || '').trim();
      if (blockText.startsWith('/') && blockText.length <= 24 && !blockText.includes(' ')) {
        const coords = getRelativeCaretCoords(range);
        setSlashMenu({
          query: blockText.slice(1),
          top: coords.top,
          left: coords.left,
          blockEl,
        });
        setSlashIndex(0);
        return;
      }
    }
    setSlashMenu(null);
  }, []);

  const insertWikiSuggestion = (asset: CrossModuleAssetRef) => {
    if (!wikiMenu) return;
    const { textNode, startOffset, endOffset } = wikiMenu;
    const raw = textNode.textContent || '';
    const insertion = `[[${asset.label}]] `;
    const nextText = raw.slice(0, startOffset) + insertion + raw.slice(endOffset);
    textNode.textContent = nextText;

    const sel = window.getSelection();
    if (sel) {
      const r = document.createRange();
      const caretPos = startOffset + insertion.length;
      r.setStart(textNode, caretPos);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
    }
    setWikiMenu(null);
    emitBlocksFromDom();
  };

  const applyFormatCommand = (command: string, value?: string) => {
    editorSurfaceRef.current?.focus();
    try {
      document.execCommand(command, false, value);
    } catch {
      // Ignore unsupported execCommand in test headless DOM
    }
    emitBlocksFromDom();
  };

  const convertActiveBlockType = (type: BlockType, clearSlash = false) => {
    const surface = editorSurfaceRef.current;
    if (!surface) return;
    surface.focus();
    const sel = window.getSelection();
    const targetEl =
      slashMenu?.blockEl ||
      (sel && sel.rangeCount > 0 ? findAncestorBlockEl(sel.getRangeAt(0).startContainer, surface) : null);

    if (clearSlash && targetEl) {
      targetEl.textContent = '';
    }

    if (type === 'divider') {
      const hr = document.createElement('hr');
      hr.setAttribute('data-block-id', generateId('blk'));
      hr.setAttribute('data-block-type', 'divider');
      hr.className = 'wc-divider';
      const p = document.createElement('p');
      p.setAttribute('data-block-id', generateId('blk'));
      p.setAttribute('data-block-type', 'paragraph');
      p.innerHTML = '<br>';
      if (targetEl && targetEl.parentNode === surface) {
        targetEl.after(hr);
        hr.after(p);
      } else {
        surface.appendChild(hr);
        surface.appendChild(p);
      }
      const r = document.createRange();
      r.setStart(p, 0);
      r.collapse(true);
      sel?.removeAllRanges();
      sel?.addRange(r);
      setSlashMenu(null);
      emitBlocksFromDom();
      return;
    }

    if (type === 'table') {
      const tbl = document.createElement('table');
      tbl.setAttribute('data-block-id', generateId('blk'));
      tbl.setAttribute('data-block-type', 'table');
      tbl.className = 'wc-table';
      tbl.innerHTML =
        '<tbody><tr><th>Coluna 1</th><th>Coluna 2</th><th>Coluna 3</th></tr><tr><td></td><td></td><td></td></tr></tbody>';
      const p = document.createElement('p');
      p.setAttribute('data-block-id', generateId('blk'));
      p.setAttribute('data-block-type', 'paragraph');
      p.innerHTML = '<br>';
      if (targetEl && targetEl.parentNode === surface) {
        targetEl.after(tbl);
        tbl.after(p);
      } else {
        surface.appendChild(tbl);
        surface.appendChild(p);
      }
      setSlashMenu(null);
      emitBlocksFromDom();
      return;
    }

    if (type === 'bullet') {
      document.execCommand('insertUnorderedList');
      setSlashMenu(null);
      emitBlocksFromDom();
      return;
    }
    if (type === 'numbered') {
      document.execCommand('insertOrderedList');
      setSlashMenu(null);
      emitBlocksFromDom();
      return;
    }

    const tagMap: Record<string, string> = {
      paragraph: 'p',
      h1: 'h1',
      h2: 'h2',
      h3: 'h3',
      quote: 'blockquote',
      callout: 'div',
      code: 'pre',
      task: 'div',
    };
    const nextTag = tagMap[type] || 'p';

    if (targetEl && targetEl.parentNode === surface) {
      const replacement = document.createElement(nextTag);
      replacement.setAttribute(
        'data-block-id',
        targetEl.getAttribute('data-block-id') || generateId('blk')
      );
      replacement.setAttribute('data-block-type', type);
      if (type === 'callout') replacement.className = 'wc-callout';
      if (type === 'code') replacement.className = 'wc-code';
      if (type === 'task') {
        replacement.className = 'wc-task-line';
        replacement.setAttribute('data-checked', 'false');
      }
      replacement.innerHTML = targetEl.innerHTML || '<br>';
      targetEl.replaceWith(replacement);

      const r = document.createRange();
      r.selectNodeContents(replacement);
      r.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(r);
    } else {
      document.execCommand('formatBlock', false, nextTag.toUpperCase());
    }

    setSlashMenu(null);
    emitBlocksFromDom();
  };

  const applyAlignment = (align: TextAlign) => {
    const surface = editorSurfaceRef.current;
    if (!surface) return;
    surface.focus();
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const blockEl = findAncestorBlockEl(sel.getRangeAt(0).startContainer, surface);
      if (blockEl) {
        blockEl.setAttribute('data-align', align);
        blockEl.style.textAlign = align;
        emitBlocksFromDom();
        return;
      }
    }
    document.execCommand(
      align === 'center' ? 'justifyCenter' : align === 'right' ? 'justifyRight' : 'justifyLeft'
    );
    emitBlocksFromDom();
  };

  const handleSurfaceKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    // 1. Wiki-link autocomplete navigation
    if (wikiMenu && wikiSuggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setWikiIndex((i) => (i + 1) % wikiSuggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setWikiIndex((i) => (i - 1 + wikiSuggestions.length) % wikiSuggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        insertWikiSuggestion(wikiSuggestions[wikiIndex] || wikiSuggestions[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setWikiMenu(null);
        return;
      }
    }

    // 2. Slash menu navigation
    if (slashMenu && slashResults.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % slashResults.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + slashResults.length) % slashResults.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const chosen = slashResults[slashIndex] || slashResults[0];
        convertActiveBlockType(chosen.type, true);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashMenu(null);
        return;
      }
    }

    // 3. Keyboard formatting shortcuts (Ctrl+B / I / U / Z / Y)
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        applyFormatCommand('bold');
        return;
      }
      if (k === 'i') {
        e.preventDefault();
        applyFormatCommand('italic');
        return;
      }
      if (k === 'u') {
        e.preventDefault();
        applyFormatCommand('underline');
        return;
      }
    }

    // 4. Live Markdown shortcuts on Space ("# ", "## ", "### ", "- ", "> ")
    if (e.key === ' ') {
      const surface = editorSurfaceRef.current;
      const sel = window.getSelection();
      if (surface && sel && sel.rangeCount > 0 && sel.isCollapsed) {
        const blockEl = findAncestorBlockEl(sel.getRangeAt(0).startContainer, surface);
        const text = (blockEl?.textContent || '').trim();
        const shortcutType: BlockType | null =
          text === '#'
            ? 'h1'
            : text === '##'
            ? 'h2'
            : text === '###'
            ? 'h3'
            : text === '>'
            ? 'quote'
            : text === '-'
            ? 'bullet'
            : text === '[]'
            ? 'task'
            : null;
        if (shortcutType && blockEl) {
          e.preventDefault();
          blockEl.textContent = '';
          convertActiveBlockType(shortcutType, false);
          return;
        }
      }
    }

    // 5. After pressing Enter inside a Heading, revert the newly created line to Paragraph
    if (e.key === 'Enter' && !e.shiftKey) {
      const surface = editorSurfaceRef.current;
      const sel = window.getSelection();
      if (surface && sel && sel.rangeCount > 0) {
        const blockEl = findAncestorBlockEl(sel.getRangeAt(0).startContainer, surface);
        const tag = blockEl?.tagName.toLowerCase();
        if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
          requestAnimationFrame(() => {
            const nextSel = window.getSelection();
            if (nextSel && nextSel.rangeCount > 0) {
              const curEl = findAncestorBlockEl(nextSel.getRangeAt(0).startContainer, surface);
              if (curEl && curEl !== blockEl && curEl.tagName.toLowerCase() === tag) {
                const p = document.createElement('p');
                p.setAttribute('data-block-id', generateId('blk'));
                p.setAttribute('data-block-type', 'paragraph');
                p.innerHTML = curEl.innerHTML || '<br>';
                curEl.replaceWith(p);
                const r = document.createRange();
                r.setStart(p, 0);
                r.collapse(true);
                nextSel.removeAllRanges();
                nextSel.addRange(r);
                emitBlocksFromDom();
              }
            }
          });
        }
      }
    }
  };

  const handleSurfaceClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const taskEl = target.closest('.wc-task-line') as HTMLElement | null;
    if (taskEl) {
      const rect = taskEl.getBoundingClientRect();
      if (e.clientX - rect.left < 28) {
        const cur = taskEl.getAttribute('data-checked') === 'true';
        taskEl.setAttribute('data-checked', cur ? 'false' : 'true');
        emitBlocksFromDom();
      }
    }
    inspectCaretAndSelection();
  };

  const openNewMarginalComment = (quoteText?: string, blockId?: string) => {
    setDraftCommentQuote(quoteText || '');
    setDraftCommentBlockId(blockId);
    setDraftCommentText('');
    setCommentsOpen(true);
    setSelectionBar(null);
  };

  const submitMarginalComment = () => {
    const text = draftCommentText.trim();
    if (!text) return;
    const created: DocComment = {
      id: generateId('cmt'),
      blockId: draftCommentBlockId,
      quote: draftCommentQuote || undefined,
      author: 'Revisor',
      text,
      resolved: false,
      replies: [],
      createdAt: new Date().toISOString(),
    };
    setComments([created, ...comments]);
    setDraftCommentText('');
    setDraftCommentQuote('');
    setDraftCommentBlockId(undefined);
    onNotify?.('Nota de revisão adicionada.');
  };

  const submitReply = (commentId: string) => {
    const replyText = (replyDrafts[commentId] || '').trim();
    if (!replyText) return;
    const reply: DocCommentReply = {
      id: generateId('rep'),
      author: 'Autor',
      text: replyText,
      createdAt: new Date().toISOString(),
    };
    setComments(
      comments.map((c) =>
        c.id === commentId ? { ...c, replies: [...(c.replies || []), reply] } : c
      )
    );
    setReplyDrafts((prev) => ({ ...prev, [commentId]: '' }));
  };

  const toggleResolveComment = (commentId: string) => {
    setComments(
      comments.map((c) => (c.id === commentId ? { ...c, resolved: !c.resolved } : c))
    );
  };

  const deleteComment = (commentId: string) => {
    setComments(comments.filter((c) => c.id !== commentId));
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, 'gi');
    const nextBlocks = blocks.map((b) => ({
      ...b,
      content: b.content ? b.content.replace(re, replaceText) : b.content,
      html: b.html ? b.html.replace(re, replaceText) : undefined,
    }));
    onChangeBlocks(nextBlocks);
    forceSyncDomFromBlocks(nextBlocks);
    onNotify?.('Substituído no documento.');
  };

  const handleExportDocx = async () => {
    const blob = await exportBlocksToDocxBlob(title || 'documento', blocks);
    const slug = (title || 'documento').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
    triggerBlobDownload(`${slug}.docx`, blob);
    onNotify?.('Exportado em .docx');
  };

  const handleExportHtml = () => {
    const html = buildWordDocumentHtml(title || 'documento', blocks);
    const slug = (title || 'documento').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
    triggerFileDownload(`${slug}.html`, html, 'text/html;charset=utf-8');
    onNotify?.('Exportado em .html');
  };

  const handleExportMarkdown = () => {
    if (onExportMd) {
      onExportMd();
      return;
    }
    const lines: string[] = [`# ${title || 'Documento'}`, ''];
    for (const b of blocks) {
      if (b.type === 'h1') lines.push(`# ${b.content}`);
      else if (b.type === 'h2') lines.push(`## ${b.content}`);
      else if (b.type === 'h3') lines.push(`### ${b.content}`);
      else if (b.type === 'bullet') lines.push(`- ${b.content}`);
      else if (b.type === 'numbered') lines.push(`1. ${b.content}`);
      else if (b.type === 'task') lines.push(`- [${b.checked ? 'x' : ' '}] ${b.content}`);
      else if (b.type === 'quote') lines.push(`> ${b.content}`);
      else if (b.type === 'callout') lines.push(`> **Nota:** ${b.content}`);
      else if (b.type === 'code') lines.push('```', b.content, '```');
      else if (b.type === 'divider') lines.push('---');
      else lines.push(b.content);
      lines.push('');
    }
    const slug = (title || 'documento').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
    triggerFileDownload(`${slug}.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
    onNotify?.('Exportado em .md');
  };

  const applyEditorialTemplate = (tpl: (typeof EDITORIAL_TEMPLATES)[number]) => {
    const newBlocks = tpl.buildBlocks();
    const empty = blocks.length === 0 || (blocks.length === 1 && !blocks[0].content.trim());
    const next = empty
      ? newBlocks
      : [...blocks, { id: generateId('blk'), type: 'divider' as const, content: '', indent: 0 }, ...newBlocks];
    onChangeBlocks(next);
    forceSyncDomFromBlocks(next);
    if (empty && (!title.trim() || title.trim().toLowerCase() === 'sem título')) {
      onChangeTitle(tpl.defaultTitle);
    }
    setTemplatesOpen(false);
    onNotify?.(`Template "${tpl.label}" aplicado.`);
  };

  const handleImportFile = async (file: File) => {
    const text = await file.text();
    const lines = text.split(/\r?\n/);
    const nextBlocks: NoteBlock[] = lines
      .map((line): NoteBlock | null => {
        const t = line.trimEnd();
        if (!t) return null;
        if (t.startsWith('# ')) return { id: generateId('blk'), type: 'h1', content: t.slice(2), indent: 0 };
        if (t.startsWith('## ')) return { id: generateId('blk'), type: 'h2', content: t.slice(3), indent: 0 };
        if (t.startsWith('### ')) return { id: generateId('blk'), type: 'h3', content: t.slice(4), indent: 0 };
        if (t.startsWith('> ')) return { id: generateId('blk'), type: 'quote', content: t.slice(2), indent: 0 };
        if (t.startsWith('- ')) return { id: generateId('blk'), type: 'bullet', content: t.slice(2), indent: 0 };
        return { id: generateId('blk'), type: 'paragraph', content: t, indent: 0 };
      })
      .filter((x): x is NoteBlock => x !== null);
    const finalBlocks = nextBlocks.length
      ? nextBlocks
      : [{ id: generateId('blk'), type: 'paragraph' as const, content: '', indent: 0 }];
    onChangeBlocks(finalBlocks);
    forceSyncDomFromBlocks(finalBlocks);
    onNotify?.(`"${file.name}" importado.`);
  };

  const insertWikiLinkTrigger = () => {
    const surface = editorSurfaceRef.current;
    if (!surface) return;
    surface.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const selectedText = sel.toString().trim();
    if (selectedText) {
      document.execCommand('insertText', false, `[[${selectedText}]]`);
      emitBlocksFromDom();
    } else {
      document.execCommand('insertText', false, '[[');
      requestAnimationFrame(() => inspectCaretAndSelection());
    }
  };

  const handleEditorContextMenu = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.shiftKey) return;
    const sel = window.getSelection();
    const selectedQuote = sel && !sel.isCollapsed ? sel.toString().trim() : '';
    const entries: ContextMenuEntry[] = [
      ...(selectedQuote
        ? [
            {
              id: 'ctx_comment_sel',
              label: 'Adicionar comentário marginal',
              icon: <MessageSquare className="w-3.5 h-3.5" />,
              onSelect: () => openNewMarginalComment(selectedQuote),
            } as ContextMenuEntry,
            { type: 'divider', id: 'ctx_div_c' } as ContextMenuEntry,
          ]
        : []),
      {
        id: 'ctx_h2',
        label: 'Converter em Título (H2)',
        icon: <Heading2 className="w-3.5 h-3.5" />,
        onSelect: () => convertActiveBlockType('h2'),
      },
      {
        id: 'ctx_quote',
        label: 'Converter em Citação',
        icon: <Quote className="w-3.5 h-3.5" />,
        onSelect: () => convertActiveBlockType('quote'),
      },
      {
        id: 'ctx_callout',
        label: 'Bloco de Destaque',
        icon: <Lightbulb className="w-3.5 h-3.5" />,
        onSelect: () => convertActiveBlockType('callout'),
      },
      {
        id: 'ctx_wiki',
        label: 'Inserir [[Wiki-Link]]',
        icon: <Link2 className="w-3.5 h-3.5" />,
        onSelect: insertWikiLinkTrigger,
      },
    ];
    openMenu(e, entries, 'Editor');
  };

  const pageMaxW =
    pageWidth === 'estreito' ? 'max-w-[660px]' : pageWidth === 'a4' ? 'max-w-[820px]' : 'max-w-[1040px]';
  const fontCls =
    fontMode === 'serif'
      ? 'font-[Georgia,Cambria,"Times_New_Roman",serif]'
      : fontMode === 'mono'
      ? 'font-mono'
      : 'font-sans';

  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--cg-bg)]">
      {/* Compact Google Docs-style Toolbar */}
      <div
        className={`border-b border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 py-1.5 flex flex-wrap items-center gap-1 transition-opacity duration-200 ${
          focusMode ? 'opacity-20 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-[var(--cg-border)]">
          <AccessibleTooltip content="Título 1" side="bottom">
            <button type="button" onClick={() => convertActiveBlockType('h1')} aria-label="Título 1" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <Heading1 className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Título 2" side="bottom">
            <button type="button" onClick={() => convertActiveBlockType('h2')} aria-label="Título 2" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <Heading2 className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Título 3" side="bottom">
            <button type="button" onClick={() => convertActiveBlockType('h3')} aria-label="Título 3" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <Heading3 className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Parágrafo normal" side="bottom">
            <button type="button" onClick={() => convertActiveBlockType('paragraph')} aria-label="Parágrafo" className="px-1.5 py-1 rounded text-[11px] font-medium hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              P
            </button>
          </AccessibleTooltip>
        </div>

        <div className="flex items-center gap-0.5 pr-1.5 border-r border-[var(--cg-border)]">
          <AccessibleTooltip content="Negrito (Ctrl+B)" side="bottom">
            <button type="button" onClick={() => applyFormatCommand('bold')} aria-label="Negrito" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <Bold className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Itálico (Ctrl+I)" side="bottom">
            <button type="button" onClick={() => applyFormatCommand('italic')} aria-label="Itálico" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <Italic className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Sublinhado (Ctrl+U)" side="bottom">
            <button type="button" onClick={() => applyFormatCommand('underline')} aria-label="Sublinhado" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <Underline className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Destacar trecho" side="bottom">
            <button type="button" onClick={() => applyFormatCommand('hiliteColor', 'rgba(250, 204, 21, 0.35)')} aria-label="Destacar" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <Highlighter className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
        </div>

        <div className="flex items-center gap-0.5 pr-1.5 border-r border-[var(--cg-border)]">
          <AccessibleTooltip content="Alinhar à esquerda" side="bottom">
            <button type="button" onClick={() => applyAlignment('left')} aria-label="Alinhar à esquerda" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Centralizar" side="bottom">
            <button type="button" onClick={() => applyAlignment('center')} aria-label="Centralizar" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <AlignCenter className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Alinhar à direita" side="bottom">
            <button type="button" onClick={() => applyAlignment('right')} aria-label="Alinhar à direita" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <AlignRight className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
        </div>

        <div className="flex items-center gap-0.5 pr-1.5 border-r border-[var(--cg-border)]">
          <AccessibleTooltip content="Lista com marcadores" side="bottom">
            <button type="button" onClick={() => convertActiveBlockType('bullet')} aria-label="Lista" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <List className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Lista numerada" side="bottom">
            <button type="button" onClick={() => convertActiveBlockType('numbered')} aria-label="Lista numerada" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <ListOrdered className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Citação" side="bottom">
            <button type="button" onClick={() => convertActiveBlockType('quote')} aria-label="Citação" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <Quote className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Callout / Destaque" side="bottom">
            <button type="button" onClick={() => convertActiveBlockType('callout')} aria-label="Callout" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <Lightbulb className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Inserir [[Wiki-link]]" side="bottom">
            <button type="button" onClick={insertWikiLinkTrigger} aria-label="Inserir Wiki-link" className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]">
              <Link2 className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
        </div>

        {/* Typography & Width */}
        <div className="flex items-center gap-1 pr-1.5 border-r border-[var(--cg-border)]">
          <select
            aria-label="Fonte"
            value={fontMode}
            onChange={(e) => setFontMode(e.target.value as 'sans' | 'serif' | 'mono')}
            className="px-1.5 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)] focus:outline-none"
          >
            <option value="serif">Serif</option>
            <option value="sans">Sans</option>
            <option value="mono">Mono</option>
          </select>
          <select
            aria-label="Tamanho"
            value={fontSizePx}
            onChange={(e) => setFontSizePx(Number(e.target.value))}
            className="px-1.5 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)] focus:outline-none tabular-nums"
          >
            {[14, 15, 16, 17, 18, 20].map((s) => (
              <option key={s} value={s}>{s}px</option>
            ))}
          </select>
          <select
            aria-label="Largura da página"
            value={pageWidth}
            onChange={(e) => setPageWidth(e.target.value as PageWidth)}
            className="px-1.5 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)] focus:outline-none"
          >
            <option value="estreito">Estreito</option>
            <option value="a4">A4</option>
            <option value="largo">Largo</option>
          </select>
        </div>

        {/* Utility actions */}
        <div className="flex items-center gap-1 ml-auto">
          <AccessibleTooltip content="Estrutura do documento (Títulos)" side="bottom">
            <button
              type="button"
              onClick={() => setOutlineOpen((v) => !v)}
              aria-label="Sumário"
              className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 ${
                outlineOpen ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]' : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              Índice
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Notas de revisão marginais" side="bottom">
            <button
              type="button"
              onClick={() => setCommentsOpen((v) => !v)}
              aria-label="Comentários marginais"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 ${
                commentsOpen ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]' : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Notas</span>
              {openCommentsCount > 0 && (
                <span className="font-mono text-[10px] tabular-nums opacity-80">({openCommentsCount})</span>
              )}
            </button>
          </AccessibleTooltip>

          {onOpenCompiler && (
            <AccessibleTooltip content="Compilar múltiplos capítulos em PDF, DOCX ou Markdown" side="bottom">
              <button
                type="button"
                onClick={onOpenCompiler}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-[11px] font-medium whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Compilar</span>
              </button>
            </AccessibleTooltip>
          )}

          <AccessibleTooltip content="Templates editoriais" side="bottom">
            <button
              type="button"
              onClick={() => setTemplatesOpen((v) => !v)}
              aria-label="Templates"
              className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]"
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Localizar e substituir" side="bottom">
            <button
              type="button"
              onClick={() => setFindOpen((v) => !v)}
              aria-label="Localizar"
              className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Importar .txt ou .md" side="bottom">
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              aria-label="Importar texto"
              className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <input
            ref={importInputRef}
            type="file"
            accept=".txt,.md"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFile(f);
              e.target.value = '';
            }}
          />

          <AccessibleTooltip content="Exportar .docx" side="bottom">
            <button type="button" onClick={() => void handleExportDocx()} aria-label="Exportar DOCX" className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]">
              <FileDown className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Exportar .md" side="bottom">
            <button type="button" onClick={handleExportMarkdown} aria-label="Exportar Markdown" className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]">
              <FileCode2 className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Exportar .html / Imprimir" side="bottom">
            <button type="button" onClick={handleExportHtml} aria-label="Exportar HTML" className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]">
              <Printer className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Modo Foco (atenua painéis laterais)" side="bottom">
            <button
              type="button"
              onClick={() => setFocusMode((v) => !v)}
              aria-label="Modo Foco"
              className={`p-1.5 rounded ${
                focusMode ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]' : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Focus className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>

          {onExitWordCraft && (
            <button
              type="button"
              onClick={onExitWordCraft}
              aria-label="Fechar editor"
              className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Find & Replace Drawer */}
      {findOpen && (
        <div className="border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)] px-4 py-2 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="Localizar..."
            className="px-2.5 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none"
          />
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Substituir por..."
            className="px-2.5 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleReplaceAll}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--cg-accent)] text-white font-medium"
          >
            <Replace className="w-3 h-3" />
            <span>Substituir tudo</span>
          </button>
          <button type="button" onClick={() => setFindOpen(false)} aria-label="Fechar busca" className="ml-auto p-1 text-[var(--cg-ink-muted)]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Templates Popover Bar */}
      {templatesOpen && (
        <div className="border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)] px-4 py-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] font-medium text-[var(--cg-ink-muted)]">Templates:</span>
          {EDITORIAL_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyEditorialTemplate(tpl)}
              className="px-2.5 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-[var(--cg-accent)] text-[var(--cg-ink)]"
            >
              {tpl.label}
            </button>
          ))}
          <button type="button" onClick={() => setTemplatesOpen(false)} className="ml-auto p-1 text-[var(--cg-ink-muted)]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Area: Optional Outline + Continuous Paper + Optional Marginal Comments */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {outlineOpen && (
          <aside className="w-52 shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-y-auto p-3 space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
              Estrutura
            </div>
            {headings.length === 0 ? (
              <p className="text-[11px] text-[var(--cg-ink-muted)]">Use H1, H2 ou H3 para gerar índice.</p>
            ) : (
              headings.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    const el = editorSurfaceRef.current?.querySelector(`[data-block-id="${h.id}"]`);
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  style={{ paddingLeft: h.type === 'h1' ? 6 : h.type === 'h2' ? 14 : 22 }}
                  className="block w-full text-left py-1 pr-2 rounded text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04] truncate"
                >
                  {h.content || 'Título vazio'}
                </button>
              ))
            )}
          </aside>
        )}

        {/* Centered Google Docs Page Scroll Surface */}
        <div
          ref={paperScrollRef}
          onContextMenu={handleEditorContextMenu}
          className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 py-6 relative bg-[var(--cg-bg)]"
        >
          {/* Floating selection popover ("Comentar trecho") */}
          {selectionBar && (
            <div
              style={{ top: selectionBar.top, left: selectionBar.left }}
              className="absolute z-30 flex items-center gap-1 px-1.5 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-xl"
            >
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  openNewMarginalComment(selectionBar.quote, selectionBar.blockId);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)] whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-3 h-3" />
                <span>Comentar trecho</span>
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormatCommand('hiliteColor', 'rgba(250, 204, 21, 0.35)');
                  setSelectionBar(null);
                }}
                aria-label="Destacar seleção"
                className="p-1 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]"
              >
                <Highlighter className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Caret-anchored [[Wiki-link]] autocomplete */}
          {wikiMenu && (
            <div
              style={{ top: wikiMenu.top, left: wikiMenu.left }}
              className="absolute z-30 w-64 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-2xl overflow-hidden"
            >
              <div className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-[var(--cg-ink-muted)] border-b border-[var(--cg-border)]">
                Link para documento ou entidade
              </div>
              {wikiSuggestions.length === 0 ? (
                <div className="px-3 py-2 text-xs text-[var(--cg-ink-muted)]">Nenhuma correspondência.</div>
              ) : (
                <div className="max-h-52 overflow-y-auto">
                  {wikiSuggestions.map((asset, idx) => (
                    <button
                      key={`${asset.kind}_${asset.id}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        insertWikiSuggestion(asset);
                      }}
                      className={`w-full px-2.5 py-1.5 flex items-center gap-2 text-left text-xs ${
                        idx === wikiIndex ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-ink)]' : 'hover:bg-white/[0.04] text-[var(--cg-ink-muted)]'
                      }`}
                    >
                      {asset.kind === 'character' ? (
                        <User className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                      ) : asset.kind === 'location' ? (
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 shrink-0 text-[var(--cg-accent-text)]" />
                      )}
                      <span className="truncate flex-1 font-medium text-[var(--cg-ink)]">{asset.label}</span>
                      <span className="text-[10px] opacity-65 shrink-0">{asset.subtitle}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Caret-anchored /Slash command menu */}
          {slashMenu && slashResults.length > 0 && (
            <div
              style={{ top: slashMenu.top, left: slashMenu.left }}
              className="absolute z-30 w-56 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-2xl max-h-64 overflow-y-auto"
            >
              {slashResults.map((cmd, idx) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.type}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      convertActiveBlockType(cmd.type, true);
                    }}
                    className={`w-full px-2.5 py-1.5 flex items-center gap-2 text-left text-xs ${
                      idx === slashIndex ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-ink)]' : 'hover:bg-white/[0.04] text-[var(--cg-ink-muted)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0 text-[var(--cg-accent-text)]" />
                    <span className="flex-1 text-[var(--cg-ink)] font-medium">{cmd.label}</span>
                    {cmd.shortcut && <span className="font-mono text-[10px] opacity-55">{cmd.shortcut}</span>}
                  </button>
                );
              })}
            </div>
          )}

          {/* Google Docs Paper Sheet */}
          <div
            className={`${pageMaxW} mx-auto rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-xl px-6 sm:px-14 py-10 min-h-[78vh]`}
          >
            <input
              type="text"
              value={title}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="Título do documento..."
              aria-label="Título do documento"
              className={`w-full bg-transparent text-2xl sm:text-3xl font-bold text-[var(--cg-ink)] placeholder:text-[var(--cg-ink-muted)]/40 focus:outline-none mb-1 ${fontCls}`}
            />
            {subtitle && (
              <div className="text-xs text-[var(--cg-ink-muted)] mb-5 pb-3 border-b border-[var(--cg-border)]/60">
                {subtitle}
              </div>
            )}
            {!subtitle && <div className="mb-5 border-b border-[var(--cg-border)]/40" />}

            {/* Unified Continuous Editable Prose Surface */}
            <div
              ref={editorSurfaceRef}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Corpo contínuo do documento"
              data-testid="wordcraft-continuous-editor"
              onInput={() => {
                emitBlocksFromDom();
                inspectCaretAndSelection();
              }}
              onKeyDown={handleSurfaceKeyDown}
              onKeyUp={inspectCaretAndSelection}
              onMouseUp={inspectCaretAndSelection}
              onClick={handleSurfaceClick}
              style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.78 }}
              className={`wc-continuous-surface outline-none min-h-[55vh] text-[var(--cg-ink)] ${fontCls} [&>p]:mb-3 [&>h1]:text-2xl [&>h1]:font-bold [&>h1]:mt-6 [&>h1]:mb-3 [&>h2]:text-xl [&>h2]:font-semibold [&>h2]:mt-5 [&>h2]:mb-2.5 [&>h3]:text-lg [&>h3]:font-semibold [&>h3]:mt-4 [&>h3]:mb-2 [&>blockquote]:border-l-2 [&>blockquote]:border-[var(--cg-accent)] [&>blockquote]:pl-4 [&>blockquote]:italic [&>blockquote]:text-[var(--cg-ink-muted)] [&>blockquote]:my-3 [&>ul]:list-disc [&>ul]:pl-6 [&>ul]:my-2.5 [&>ol]:list-decimal [&>ol]:pl-6 [&>ol]:my-2.5 [&_.wc-callout]:rounded-lg [&_.wc-callout]:border [&_.wc-callout]:border-[var(--cg-border)] [&_.wc-callout]:bg-[var(--cg-surface-soft)] [&_.wc-callout]:px-3.5 [&_.wc-callout]:py-2.5 [&_.wc-callout]:my-3 [&_.wc-code]:rounded-lg [&_.wc-code]:bg-black/30 [&_.wc-code]:p-3 [&_.wc-code]:font-mono [&_.wc-code]:text-sm [&_.wc-code]:my-3 [&_.wc-divider]:border-t [&_.wc-divider]:border-[var(--cg-border)] [&_.wc-divider]:my-5 [&_.wc-table]:w-full [&_.wc-table]:border-collapse [&_.wc-table]:my-3 [&_.wc-table_th]:border [&_.wc-table_th]:border-[var(--cg-border)] [&_.wc-table_th]:bg-[var(--cg-surface-soft)] [&_.wc-table_th]:px-2.5 [&_.wc-table_th]:py-1.5 [&_.wc-table_td]:border [&_.wc-table_td]:border-[var(--cg-border)] [&_.wc-table_td]:px-2.5 [&_.wc-table_td]:py-1.5 [&_.wc-wikilink]:text-[var(--cg-accent-text)] [&_.wc-wikilink]:font-medium [&_.wc-highlight]:bg-amber-400/30 [&_.wc-highlight]:px-0.5 [&_.wc-highlight]:rounded [&_.wc-task-line]:pl-6 [&_.wc-task-line]:relative [&_.wc-task-line]:my-1.5`}
            />
          </div>
        </div>

        {/* Right Marginal Comments Panel */}
        {commentsOpen && (
          <aside className="w-72 shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-col min-h-0">
            <div className="px-3 py-2.5 border-b border-[var(--cg-border)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
                <span className="text-xs font-semibold text-[var(--cg-ink)]">Notas de Revisão</span>
              </div>
              <div className="flex items-center gap-1">
                <select
                  aria-label="Filtrar comentários"
                  value={commentFilter}
                  onChange={(e) => setCommentFilter(e.target.value as 'all' | 'open' | 'resolved')}
                  className="bg-[var(--cg-bg)] border border-[var(--cg-border)] rounded px-1.5 py-0.5 text-[10px] text-[var(--cg-ink)]"
                >
                  <option value="open">Abertas</option>
                  <option value="resolved">Resolvidas</option>
                  <option value="all">Todas</option>
                </select>
                <button
                  type="button"
                  onClick={() => setCommentsOpen(false)}
                  aria-label="Fechar notas de revisão"
                  className="p-1 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* New comment composer */}
            <div className="p-3 border-b border-[var(--cg-border)] space-y-2 bg-[var(--cg-bg)]/40">
              {draftCommentQuote && (
                <div className="px-2 py-1 rounded border-l-2 border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[11px] italic text-[var(--cg-ink)] line-clamp-2">
                  "{draftCommentQuote}"
                </div>
              )}
              <textarea
                rows={2}
                value={draftCommentText}
                onChange={(e) => setDraftCommentText(e.target.value)}
                placeholder={
                  draftCommentQuote
                    ? 'Escreva seu comentário sobre este trecho...'
                    : 'Adicionar nota marginal ao documento...'
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-none"
              />
              <div className="flex items-center justify-end gap-1.5">
                {draftCommentQuote && (
                  <button
                    type="button"
                    onClick={() => setDraftCommentQuote('')}
                    className="px-2 py-1 rounded text-[11px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                  >
                    Limpar trecho
                  </button>
                )}
                <button
                  type="button"
                  disabled={!draftCommentText.trim()}
                  onClick={submitMarginalComment}
                  className="px-2.5 py-1 rounded bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] disabled:opacity-40 text-white text-[11px] font-medium"
                >
                  Comentar
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {filteredComments.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--cg-ink-muted)]">
                  Selecione um trecho no texto ou escreva acima para registrar revisão.
                </div>
              ) : (
                filteredComments.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-lg border p-2.5 space-y-2 text-xs ${
                      c.resolved
                        ? 'border-[var(--cg-border)]/50 bg-[var(--cg-bg)]/40 opacity-65'
                        : 'border-[var(--cg-border)] bg-[var(--cg-bg)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-[11px] text-[var(--cg-ink)]">
                        {c.author || 'Revisor'}
                      </span>
                      <div className="flex items-center gap-1">
                        <AccessibleTooltip content={c.resolved ? 'Reabrir comentário' : 'Marcar como resolvido'} side="top">
                          <button
                            type="button"
                            onClick={() => toggleResolveComment(c.id)}
                            aria-label={c.resolved ? 'Reabrir comentário' : 'Resolver comentário'}
                            className={`p-1 rounded ${
                              c.resolved
                                ? 'text-emerald-400 hover:bg-emerald-500/10'
                                : 'text-[var(--cg-ink-muted)] hover:text-emerald-400 hover:bg-white/[0.06]'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                        </AccessibleTooltip>
                        <button
                          type="button"
                          onClick={() => deleteComment(c.id)}
                          aria-label="Excluir comentário"
                          className="p-1 rounded text-[var(--cg-ink-muted)] hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {c.quote && (
                      <div className="px-2 py-1 rounded border-l-2 border-amber-400/70 bg-amber-400/10 text-[11px] italic text-[var(--cg-ink-muted)]">
                        "{c.quote}"
                      </div>
                    )}

                    <p className="text-[var(--cg-ink)] leading-relaxed">{c.text}</p>

                    {(c.replies || []).length > 0 && (
                      <div className="pl-2.5 border-l border-[var(--cg-border)] space-y-1.5 pt-1">
                        {(c.replies || []).map((rep) => (
                          <div key={rep.id} className="text-[11px]">
                            <span className="font-medium text-[var(--cg-ink)]">{rep.author}: </span>
                            <span className="text-[var(--cg-ink-muted)]">{rep.text}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-1 pt-1">
                      <input
                        type="text"
                        value={replyDrafts[c.id] || ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') submitReply(c.id);
                        }}
                        placeholder="Responder..."
                        className="flex-1 min-w-0 px-2 py-1 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => submitReply(c.id)}
                        aria-label="Enviar resposta"
                        className="p-1 rounded bg-[var(--cg-surface-soft)] hover:bg-[var(--cg-accent)] hover:text-white text-[var(--cg-ink-muted)]"
                      >
                        <Reply className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Status Footer */}
      <div
        className={`border-t border-[var(--cg-border)] bg-[var(--cg-surface)] px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--cg-ink-muted)] transition-opacity duration-200 ${
          focusMode ? 'opacity-20 hover:opacity-100' : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span>{stats.words.toLocaleString('pt-BR')} palavras</span>
          <span>{stats.chars.toLocaleString('pt-BR')} car.</span>
          <span>~{stats.readingMinutes} min leitura</span>
        </div>

        <div className="flex items-center gap-2">
          <Target className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
          {editingGoal ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number.parseInt(goalDraft, 10);
                const next = Number.isFinite(parsed) ? Math.max(50, Math.min(50000, parsed)) : 500;
                setDailyWordGoal(next);
                setGoalDraft(String(next));
                setEditingGoal(false);
                try {
                  window.localStorage.setItem(WORD_GOAL_STORAGE_KEY, String(next));
                } catch {
                  // Ignore storage errors
                }
              }}
              className="flex items-center gap-1"
            >
              <input
                type="number"
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                className="w-16 px-1.5 py-0.5 rounded bg-[var(--cg-bg)] border border-[var(--cg-accent)] text-[11px] font-mono text-[var(--cg-ink)]"
              />
              <button type="submit" className="p-0.5 text-emerald-400" aria-label="Salvar meta">
                <Check className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingGoal(true)}
              className="font-mono tabular-nums hover:text-[var(--cg-ink)]"
            >
              Meta: {stats.words}/{dailyWordGoal} ({goalPct}%)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
