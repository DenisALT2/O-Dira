import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  Check,
  CheckSquare,
  Code,
  FileCode2,
  FileDown,
  FileText,
  Focus,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  LayoutTemplate,
  Lightbulb,
  Link2,
  List,
  ListOrdered,
  MapPin,
  MessageSquare,
  Minus,
  Plus,
  Printer,
  Quote,
  Replace,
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
import type { BlockType, DocComment, NoteBlock } from '../../types/vault';
import {
  resolveWikiLinkSuggestions,
  type CrossModuleAssetRef,
} from '../../services/crossModuleService';
import {
  buildWordDocumentHtml,
  computeDocumentStats,
  exportBlocksToDocxBlob,
} from '../../utils/craftLogic';
import { triggerBlobDownload } from '../../store/blobDb';
import { triggerFileDownload } from '../../store/vaultDb';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu, type ContextMenuEntry } from '../ContextMenu';

interface WordCraftEditorProps {
  title: string;
  subtitle?: string;
  blocks: NoteBlock[];
  onChangeTitle: (next: string) => void;
  onChangeBlocks: (next: NoteBlock[]) => void;
  onExportMd?: () => void;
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
  description: string;
  shortcut?: string;
  keywords: string;
  icon: typeof FileText;
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    type: 'h1',
    label: 'Título 1',
    description: 'Cabeçalho principal de seção',
    shortcut: '# ',
    keywords: 'h1 titulo 1 heading cabecalho',
    icon: Heading1,
  },
  {
    type: 'h2',
    label: 'Título 2',
    description: 'Subtítulo de capítulo ou cena',
    shortcut: '## ',
    keywords: 'h2 titulo 2 subtitulo',
    icon: Heading2,
  },
  {
    type: 'h3',
    label: 'Título 3',
    description: 'Cabeçalho menor',
    shortcut: '### ',
    keywords: 'h3 titulo 3 menor',
    icon: Heading3,
  },
  {
    type: 'bullet',
    label: 'Lista',
    description: 'Lista simples com marcadores',
    shortcut: '- ',
    keywords: 'lista bullet topicos marcadores',
    icon: List,
  },
  {
    type: 'numbered',
    label: 'Numerada',
    description: 'Lista ordenada passo a passo',
    keywords: 'numerada ordenada lista 123',
    icon: ListOrdered,
  },
  {
    type: 'task',
    label: 'Tarefa',
    description: 'Item de checklist marcável',
    shortcut: '[] ',
    keywords: 'tarefa todo checklist checkbox',
    icon: CheckSquare,
  },
  {
    type: 'quote',
    label: 'Citação',
    description: 'Trecho em destaque ou epígrafe',
    shortcut: '> ',
    keywords: 'citacao quote epigrafe fala',
    icon: Quote,
  },
  {
    type: 'callout',
    label: 'Callout',
    description: 'Caixa de destaque editorial ou nota',
    keywords: 'callout destaque aviso nota bloco',
    icon: Lightbulb,
  },
  {
    type: 'code',
    label: 'Código',
    description: 'Bloco monoespaçado ou estrutura',
    keywords: 'codigo code mono snippet',
    icon: Code,
  },
  {
    type: 'table',
    label: 'Tabela',
    description: 'Grade editável de linhas e colunas',
    keywords: 'tabela table grade matriz',
    icon: Table2,
  },
  {
    type: 'divider',
    label: 'Divisor',
    description: 'Linha horizontal de separação',
    keywords: 'divisor linha separador hr quebra',
    icon: Minus,
  },
];

function normalizeSearchStr(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

interface EditorialTemplate {
  id: string;
  label: string;
  description: string;
  defaultTitle: string;
  buildBlocks: () => NoteBlock[];
}

const EDITORIAL_TEMPLATES: EditorialTemplate[] = [
  {
    id: 'book-chapter',
    label: 'Capítulo de Livro',
    description: 'Estrutura narrativa com abertura, conflito e gancho',
    defaultTitle: 'Capítulo 1 — Título provisório',
    buildBlocks: () => [
      { id: generateId('blk'), type: 'callout', content: 'Objetivo do capítulo: apresentar o conflito central e mover o arco emocional.' },
      { id: generateId('blk'), type: 'h2', content: 'Cena de Abertura' },
      { id: generateId('blk'), type: 'paragraph', content: 'Estabeleça atmosfera, ponto de vista e o detalhe sensorial que ancora o leitor.' },
      { id: generateId('blk'), type: 'h2', content: 'Desenvolvimento e Tensão' },
      { id: generateId('blk'), type: 'paragraph', content: 'Confronto de interesses, diálogo com subtexto ou descoberta que altera os planos.' },
      { id: generateId('blk'), type: 'h2', content: 'Gancho Final' },
      { id: generateId('blk'), type: 'quote', content: 'Uma imagem ou decisão final que puxe o leitor para o próximo capítulo.' },
      { id: generateId('blk'), type: 'task', checked: false, content: 'Revisar ritmo e consistência com [[Personagens]]' },
    ],
  },
  {
    id: 'character-sheet',
    label: 'Ficha de Personagem',
    description: 'Perfil completo com atributos, arco e vínculos',
    defaultTitle: 'Ficha — Nome do Personagem',
    buildBlocks: () => [
      { id: generateId('blk'), type: 'callout', content: 'Papel na história: Protagonista / Antagonista / Aliado · Arquétipo central.' },
      {
        id: generateId('blk'),
        type: 'table',
        content: '',
        tableData: [
          ['Aspecto', 'Detalhes'],
          ['Idade / Aparência', 'Traços marcantes e linguagem corporal'],
          ['Desejo consciente', 'O que busca alcançar na superfície'],
          ['Necessidade oculta', 'A verdade emocional que precisa aprender'],
          ['Falha trágica / Medo', 'Obstáculo interno recorrente'],
        ],
      },
      { id: generateId('blk'), type: 'h2', content: 'Arco Narrativo' },
      { id: generateId('blk'), type: 'bullet', content: 'Estado inicial e crença limitante' },
      { id: generateId('blk'), type: 'bullet', content: 'Ponto de virada decisivo' },
      { id: generateId('blk'), type: 'h2', content: 'Vínculos e Lugares' },
      { id: generateId('blk'), type: 'paragraph', content: 'Relações principais com [[Aliado]] e origens em [[Local]].' },
    ],
  },
  {
    id: 'scene-script',
    label: 'Cena / Roteiro',
    description: 'Cabeçalho de cena, ação, diálogo e direção',
    defaultTitle: 'Cena 01 — INT. ESTÚDIO — NOITE',
    buildBlocks: () => [
      { id: generateId('blk'), type: 'callout', content: 'Beats da cena: entrada tardia, virada de poder, saída antecipada.' },
      { id: generateId('blk'), type: 'h2', content: 'INT. LOCAL DA CENA — NOITE' },
      { id: generateId('blk'), type: 'paragraph', content: 'Descrição objetiva da luz, som ambiente e movimentação inicial em tela.' },
      { id: generateId('blk'), type: 'quote', content: 'PERSONAGEM A: (em voz baixa) "Você sabia o tempo todo que a porta não estava trancada."' },
      { id: generateId('blk'), type: 'paragraph', content: 'Silêncio tenso. A câmera acompanha o olhar de PERSONAGEM B até a mesa.' },
      { id: generateId('blk'), type: 'h3', content: 'Notas de Direção & Som' },
      { id: generateId('blk'), type: 'task', checked: false, content: 'Definir paleta de luz e plano-detalhe de encerramento' },
    ],
  },
  {
    id: 'research-note',
    label: 'Nota de Pesquisa',
    description: 'Tese, fontes, citações-chave e síntese',
    defaultTitle: 'Pesquisa — Tema Central',
    buildBlocks: () => [
      { id: generateId('blk'), type: 'callout', content: 'Pergunta de pesquisa: qual hipótese ou problema esta nota busca responder?' },
      { id: generateId('blk'), type: 'h2', content: 'Achados Principais' },
      { id: generateId('blk'), type: 'bullet', content: 'Evidência 1 — contexto histórico ou técnico' },
      { id: generateId('blk'), type: 'bullet', content: 'Evidência 2 — contraponto ou nuance relevante' },
      { id: generateId('blk'), type: 'quote', content: '"Citação direta de referência com página e autor."' },
      { id: generateId('blk'), type: 'h2', content: 'Síntese e Próximos Passos' },
      { id: generateId('blk'), type: 'task', checked: false, content: 'Cruzar fontes com [[Biblioteca]]' },
    ],
  },
];

function extractWikiLinks(text: string): string[] {
  const matches: string[] = [];
  const regex = /\[\[([^[\]]+)\]\]/g;
  let m: RegExpExecArray | null = regex.exec(text);
  while (m) {
    const label = m[1].trim();
    if (label && !matches.includes(label)) {
      matches.push(label);
    }
    m = regex.exec(text);
  }
  return matches;
}

const WORD_GOAL_STORAGE_KEY = 'odira_wordcraft_daily_goal';

function readSavedWordGoal(): number {
  try {
    const raw = window.localStorage.getItem(WORD_GOAL_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 500;
    return Number.isFinite(parsed) && parsed >= 50 ? parsed : 500;
  } catch {
    return 500;
  }
}

function AssetKindIcon({ kind }: { kind: CrossModuleAssetRef['kind'] }) {
  switch (kind) {
    case 'character':
      return <User className="w-3.5 h-3.5 text-teal-400 shrink-0" />;
    case 'location':
      return <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
    case 'book':
      return <BookOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    case 'gallery':
      return <ImageIcon className="w-3.5 h-3.5 text-blue-400 shrink-0" />;
    default:
      return <Link2 className="w-3.5 h-3.5 text-[var(--cg-accent-text)] shrink-0" />;
  }
}

export function WordCraftEditor({
  title,
  subtitle,
  blocks,
  onChangeTitle,
  onChangeBlocks,
  onExportMd,
  onNotify,
  wikiAssets = [],
  onFocusModeChange,
}: WordCraftEditorProps) {
  const { openMenu } = useContextMenu();
  const [focusedId, setFocusedId] = useState<string>(blocks[0]?.id || '');
  const [align, setAlign] = useState<TextAlign>('left');
  const [pageWidth, setPageWidth] = useState<PageWidth>('a4');
  const [fontFamily, setFontFamily] = useState<'serif' | 'sans' | 'mono'>('serif');
  const [fontSize, setFontSize] = useState(16);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<DocComment[]>([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [focusMode, setFocusMode] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [dailyWordGoal, setDailyWordGoal] = useState<number>(readSavedWordGoal);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(dailyWordGoal));
  const [hoveredWiki, setHoveredWiki] = useState<{
    blockId: string;
    label: string;
  } | null>(null);

  // Slash command menu state
  const [slashMenu, setSlashMenu] = useState<{ blockId: string; query: string } | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);

  // Wiki-link autocomplete state
  const [wikiMenu, setWikiMenu] = useState<{
    blockId: string;
    startOffset: number;
    cursorOffset: number;
    query: string;
  } | null>(null);
  const [wikiIndex, setWikiIndex] = useState(0);

  const inputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const blockWrapperRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const importRef = useRef<HTMLInputElement>(null);

  const activeBlock = useMemo(
    () => blocks.find((b) => b.id === focusedId) || blocks[0] || null,
    [blocks, focusedId]
  );

  const stats = useMemo(() => computeDocumentStats(title, blocks), [title, blocks]);
  const estimatedPages = useMemo(
    () => (stats.words === 0 ? 0 : Math.max(1, Math.ceil(stats.words / 250))),
    [stats.words]
  );
  const estimatedReadingMinutes = useMemo(
    () => (stats.words === 0 ? 0 : Math.max(1, Math.ceil(stats.words / 200))),
    [stats.words]
  );
  const wordGoalPct = useMemo(
    () => Math.min(100, Math.round((stats.words / Math.max(1, dailyWordGoal)) * 100)),
    [dailyWordGoal, stats.words]
  );

  const filteredSlashCommands = useMemo(() => {
    if (!slashMenu) return [];
    const q = normalizeSearchStr(slashMenu.query.trim());
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        normalizeSearchStr(cmd.label).includes(q) ||
        normalizeSearchStr(cmd.keywords).includes(q) ||
        normalizeSearchStr(cmd.type).includes(q)
    );
  }, [slashMenu]);

  const wikiSuggestions = useMemo(() => {
    if (!wikiMenu || wikiAssets.length === 0) return [];
    return resolveWikiLinkSuggestions(wikiMenu.query, wikiAssets, 8);
  }, [wikiMenu, wikiAssets]);

  const toggleFocusMode = () => {
    setFocusMode((prev) => {
      const next = !prev;
      onFocusModeChange?.(next);
      return next;
    });
  };

  useEffect(() => {
    if (!focusMode || !focusedId) return;
    const wrapper = blockWrapperRefs.current[focusedId];
    if (wrapper) {
      wrapper.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusMode, focusedId]);

  const matchCount = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q) return 0;
    let total = 0;
    for (const b of blocks) {
      const hay = (b.content || '').toLowerCase();
      let idx = 0;
      while ((idx = hay.indexOf(q, idx)) !== -1) {
        total++;
        idx += q.length;
      }
    }
    return total;
  }, [blocks, findQuery]);

  const updateBlock = (id: string, patch: Partial<NoteBlock>) => {
    onChangeBlocks(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const setActiveBlockType = (type: BlockType) => {
    if (!activeBlock) return;
    updateBlock(activeBlock.id, {
      type,
      checked: type === 'task' ? Boolean(activeBlock.checked) : undefined,
      tableData:
        type === 'table'
          ? activeBlock.tableData || [
              ['Coluna 1', 'Coluna 2', 'Coluna 3'],
              ['', '', ''],
            ]
          : activeBlock.tableData,
    });
  };

  const wrapSelection = (before: string, after = before) => {
    if (!activeBlock) return;
    const el = inputRefs.current[activeBlock.id];
    const val = activeBlock.content || '';
    if (!el) {
      updateBlock(activeBlock.id, { content: `${val}${before}${after}` });
      return;
    }
    const start = el.selectionStart ?? val.length;
    const end = el.selectionEnd ?? val.length;
    const selected = val.slice(start, end) || 'texto';
    const next = `${val.slice(0, start)}${before}${selected}${after}${val.slice(end)}`;
    updateBlock(activeBlock.id, { content: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const insertBlockAfter = (afterId: string | null, type: BlockType = 'paragraph', content = '') => {
    const created: NoteBlock = {
      id: generateId('blk'),
      type,
      content,
      indent: 0,
      checked: type === 'task' ? false : undefined,
      tableData:
        type === 'table'
          ? [
              ['Coluna 1', 'Coluna 2', 'Coluna 3'],
              ['', '', ''],
            ]
          : undefined,
    };
    const next = [...blocks];
    const idx = afterId ? next.findIndex((b) => b.id === afterId) : next.length - 1;
    next.splice(idx < 0 ? next.length : idx + 1, 0, created);
    onChangeBlocks(next);
    setFocusedId(created.id);
    requestAnimationFrame(() => inputRefs.current[created.id]?.focus());
  };

  const applySlashCommand = (blockId: string, cmd: SlashCommandItem) => {
    setSlashMenu(null);
    setSlashIndex(0);

    if (cmd.type === 'divider') {
      const idx = blocks.findIndex((b) => b.id === blockId);
      const nextPara: NoteBlock = {
        id: generateId('blk'),
        type: 'paragraph',
        content: '',
        indent: 0,
      };
      const next = blocks.map((b) =>
        b.id === blockId ? { ...b, type: 'divider' as BlockType, content: '' } : b
      );
      next.splice(idx < 0 ? next.length : idx + 1, 0, nextPara);
      onChangeBlocks(next);
      setFocusedId(nextPara.id);
      requestAnimationFrame(() => inputRefs.current[nextPara.id]?.focus());
      return;
    }

    if (cmd.type === 'table') {
      updateBlock(blockId, {
        type: 'table',
        content: '',
        tableData: [
          ['Coluna 1', 'Coluna 2', 'Coluna 3'],
          ['', '', ''],
        ],
      });
      return;
    }

    updateBlock(blockId, {
      type: cmd.type,
      content: '',
      checked: cmd.type === 'task' ? false : undefined,
    });
    requestAnimationFrame(() => {
      const el = inputRefs.current[blockId];
      if (el) {
        el.focus();
        el.setSelectionRange(0, 0);
      }
    });
  };

  const applyWikiSuggestion = (block: NoteBlock, asset: CrossModuleAssetRef) => {
    if (!wikiMenu || wikiMenu.blockId !== block.id) return;
    const val = block.content || '';
    const before = val.slice(0, wikiMenu.startOffset);
    const afterRaw = val.slice(wikiMenu.cursorOffset);
    const after = afterRaw.startsWith(']]') ? afterRaw.slice(2) : afterRaw;
    const inserted = `[[${asset.label}]]`;
    const nextVal = `${before}${inserted}${after}`;
    const nextCursor = before.length + inserted.length;

    updateBlock(block.id, { content: nextVal });
    setWikiMenu(null);
    setWikiIndex(0);

    requestAnimationFrame(() => {
      const el = inputRefs.current[block.id];
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const detectWikiTrigger = (blockId: string, value: string, cursorPos: number) => {
    if (wikiAssets.length === 0) {
      if (wikiMenu?.blockId === blockId) setWikiMenu(null);
      return;
    }
    const beforeCursor = value.slice(0, cursorPos);
    const match = beforeCursor.match(/\[\[([^[\]\n]{0,48})$/);
    if (match) {
      setWikiMenu({
        blockId,
        startOffset: cursorPos - match[0].length,
        cursorOffset: cursorPos,
        query: match[1],
      });
      setWikiIndex(0);
    } else if (wikiMenu?.blockId === blockId) {
      setWikiMenu(null);
    }
  };

  const handleBlockContentChange = (
    block: NoteBlock,
    rawVal: string,
    target: HTMLTextAreaElement
  ) => {
    // 1. Live Markdown shortcuts at start of block
    if (block.type !== 'code') {
      const mdRules: Array<{ regex: RegExp; type: BlockType; checked?: boolean }> = [
        { regex: /^###\s+([\s\S]*)$/, type: 'h3' },
        { regex: /^##\s+([\s\S]*)$/, type: 'h2' },
        { regex: /^#\s+([\s\S]*)$/, type: 'h1' },
        { regex: /^-\s+([\s\S]*)$/, type: 'bullet' },
        { regex: /^>\s+([\s\S]*)$/, type: 'quote' },
        { regex: /^\[\s?\]\s+([\s\S]*)$/, type: 'task', checked: false },
      ];
      for (const rule of mdRules) {
        const m = rawVal.match(rule.regex);
        if (m) {
          const stripped = m[1] || '';
          updateBlock(block.id, {
            type: rule.type,
            content: stripped,
            ...(rule.checked !== undefined ? { checked: rule.checked } : {}),
          });
          setSlashMenu(null);
          setWikiMenu(null);
          requestAnimationFrame(() => {
            const el = inputRefs.current[block.id];
            if (el) {
              el.focus();
              el.setSelectionRange(stripped.length, stripped.length);
              el.style.height = 'auto';
              el.style.height = `${el.scrollHeight}px`;
            }
          });
          return;
        }
      }
    }

    updateBlock(block.id, { content: rawVal });
    target.style.height = 'auto';
    target.style.height = `${target.scrollHeight}px`;

    // 2. Slash command detection at start of block
    if (block.type !== 'code' && rawVal.startsWith('/') && !rawVal.includes('\n') && rawVal.length <= 28) {
      setSlashMenu({ blockId: block.id, query: rawVal.slice(1) });
      setSlashIndex(0);
      setWikiMenu(null);
      return;
    } else if (slashMenu?.blockId === block.id) {
      setSlashMenu(null);
    }

    // 3. Wiki-link autocomplete detection (`[[Nome`)
    const cursorPos = target.selectionStart ?? rawVal.length;
    detectWikiTrigger(block.id, rawVal, cursorPos);
  };

  const removeBlock = (id: string) => {
    if (blocks.length <= 1) {
      onChangeBlocks([{ id: blocks[0].id, type: 'paragraph', content: '', indent: 0 }]);
      return;
    }
    const idx = blocks.findIndex((b) => b.id === id);
    const next = blocks.filter((b) => b.id !== id);
    onChangeBlocks(next);
    const prev = next[Math.max(0, idx - 1)];
    if (prev) {
      setFocusedId(prev.id);
      requestAnimationFrame(() => inputRefs.current[prev.id]?.focus());
    }
  };

  const handleReplaceAll = () => {
    const q = findQuery;
    if (!q) return;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, 'gi');
    onChangeBlocks(
      blocks.map((b) => ({
        ...b,
        content: b.content ? b.content.replace(re, replaceText) : b.content,
      }))
    );
    onNotify?.('Substituído.');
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
      else if (b.type === 'table' && b.tableData && b.tableData.length > 0) {
        const [head, ...rest] = b.tableData;
        lines.push(`| ${head.join(' | ')} |`);
        lines.push(`| ${head.map(() => '---').join(' | ')} |`);
        for (const row of rest) lines.push(`| ${row.join(' | ')} |`);
      } else {
        lines.push(b.content);
      }
      lines.push('');
    }
    const slug = (title || 'documento').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
    triggerFileDownload(`${slug}.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
    onNotify?.('Exportado em .md');
  };

  const applyEditorialTemplate = (tpl: EditorialTemplate) => {
    const newBlocks = tpl.buildBlocks();
    const isEffectivelyEmpty =
      blocks.length === 0 || (blocks.length === 1 && !blocks[0].content.trim());
    if (isEffectivelyEmpty) {
      onChangeBlocks(newBlocks);
      if (!title.trim() || title.trim().toLowerCase() === 'sem título') {
        onChangeTitle(tpl.defaultTitle);
      }
    } else {
      onChangeBlocks([
        ...blocks,
        { id: generateId('blk'), type: 'divider', content: '' },
        ...newBlocks,
      ]);
    }
    setFocusedId(newBlocks[0]?.id || '');
    setTemplatesOpen(false);
    onNotify?.(`Template "${tpl.label}" aplicado.`);
  };

  const saveDailyWordGoal = (rawVal: string) => {
    const parsed = Number.parseInt(rawVal, 10);
    const next = Number.isFinite(parsed) ? Math.max(50, Math.min(50000, parsed)) : 500;
    setDailyWordGoal(next);
    setGoalDraft(String(next));
    setEditingGoal(false);
    try {
      window.localStorage.setItem(WORD_GOAL_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage quota errors
    }
    onNotify?.(`Meta diária definida para ${next} palavras.`);
  };

  const insertWikiLinkAtFocus = () => {
    const target = activeBlock;
    if (!target || target.type === 'divider' || target.type === 'table') {
      const created: NoteBlock = { id: generateId('blk'), type: 'paragraph', content: '[[Novo Link]]' };
      onChangeBlocks([...blocks, created]);
      setFocusedId(created.id);
      return;
    }
    const el = inputRefs.current[target.id];
    const start = el?.selectionStart ?? target.content.length;
    const end = el?.selectionEnd ?? target.content.length;
    const selectedText = target.content.slice(start, end).trim();
    const insertion = selectedText ? `[[${selectedText}]]` : '[[';
    const nextVal = target.content.slice(0, start) + insertion + target.content.slice(end);
    updateBlock(target.id, { content: nextVal });
    const nextCursor = start + insertion.length;
    if (!selectedText) {
      setWikiMenu({
        blockId: target.id,
        startOffset: start,
        cursorOffset: nextCursor,
        query: '',
      });
      setWikiIndex(0);
    }
    requestAnimationFrame(() => {
      const input = inputRefs.current[target.id];
      if (input) {
        input.focus();
        input.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleEditorContextMenu = (e: ReactMouseEvent<HTMLDivElement>) => {
    const afterId = activeBlock?.id || blocks[blocks.length - 1]?.id || null;
    const entries: ContextMenuEntry[] = [
      { type: 'label', id: 'lbl_blk', text: 'Inserir Bloco Rápido' },
      {
        id: 'ins_h2',
        label: 'Título de Seção (H2)',
        icon: <Heading2 className="w-3.5 h-3.5" />,
        onSelect: () => insertBlockAfter(afterId, 'h2'),
      },
      {
        id: 'ins_callout',
        label: 'Bloco de Destaque (Callout)',
        icon: <Lightbulb className="w-3.5 h-3.5" />,
        onSelect: () => insertBlockAfter(afterId, 'callout'),
      },
      {
        id: 'ins_quote',
        label: 'Citação',
        icon: <Quote className="w-3.5 h-3.5" />,
        onSelect: () => insertBlockAfter(afterId, 'quote'),
      },
      {
        id: 'ins_task',
        label: 'Checklist / Tarefa',
        icon: <CheckSquare className="w-3.5 h-3.5" />,
        onSelect: () => insertBlockAfter(afterId, 'task'),
      },
      {
        id: 'ins_table',
        label: 'Tabela',
        icon: <Table2 className="w-3.5 h-3.5" />,
        onSelect: () => insertBlockAfter(afterId, 'table'),
      },
      { type: 'divider', id: 'div_wiki' },
      {
        id: 'ins_wiki',
        label: 'Criar Link [[...]]',
        icon: <Link2 className="w-3.5 h-3.5" />,
        shortcut: '[[',
        onSelect: insertWikiLinkAtFocus,
      },
      { type: 'divider', id: 'div_exp' },
      {
        id: 'exp_md_ctx',
        label: 'Exportar Markdown (.md)',
        icon: <FileDown className="w-3.5 h-3.5" />,
        onSelect: handleExportMarkdown,
      },
    ];
    openMenu(e, entries, 'WordCraft');
  };

  const handleImportTextFile = async (file: File) => {
    const raw = await file.text();
    const lines = raw.replace(/\r\n/g, '\n').split('\n');
    const parsed: NoteBlock[] = [];
    for (const line of lines) {
      const t = line.trim();
      if (!t) continue;
      if (/^#\s+/.test(t)) parsed.push({ id: generateId('blk'), type: 'h1', content: t.slice(2), indent: 0 });
      else if (/^##\s+/.test(t)) parsed.push({ id: generateId('blk'), type: 'h2', content: t.slice(3), indent: 0 });
      else if (/^###\s+/.test(t)) parsed.push({ id: generateId('blk'), type: 'h3', content: t.slice(4), indent: 0 });
      else if (/^>\s+/.test(t)) parsed.push({ id: generateId('blk'), type: 'quote', content: t.slice(2), indent: 0 });
      else if (/^[-*]\s+\[[ xX]\]\s+/.test(t)) {
        parsed.push({
          id: generateId('blk'),
          type: 'task',
          checked: /\[[xX]\]/.test(t),
          content: t.replace(/^[-*]\s+\[[ xX]\]\s+/, ''),
          indent: 0,
        });
      } else if (/^[-*]\s+/.test(t)) {
        parsed.push({ id: generateId('blk'), type: 'bullet', content: t.slice(2), indent: 0 });
      } else {
        parsed.push({ id: generateId('blk'), type: 'paragraph', content: t, indent: 0 });
      }
    }
    if (parsed.length > 0) {
      onChangeBlocks([...blocks.filter((b) => b.content.trim() || b.type === 'table'), ...parsed]);
      onNotify?.('Conteúdo importado.');
    }
  };

  const widthClass =
    pageWidth === 'estreito'
      ? 'max-w-[640px]'
      : pageWidth === 'largo'
      ? 'max-w-[960px]'
      : 'max-w-[794px]';

  const fontClass =
    fontFamily === 'serif'
      ? 'font-editorial'
      : fontFamily === 'mono'
      ? 'font-mono'
      : 'font-sans';

  const alignClass =
    align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#0B0E13]">
      {/* WordCraft Compact Formatting Ribbon */}
      <div
        className={`px-3 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center gap-1 shrink-0 transition-opacity duration-200 ${
          focusMode ? 'opacity-25 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
        }`}
      >
        {/* Font family + size */}
        <select
          value={fontFamily}
          onChange={(e) => setFontFamily(e.target.value as 'serif' | 'sans' | 'mono')}
          title="Fonte"
          aria-label="Fonte"
          className="px-2 py-1 text-[11px] rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
        >
          <option value="serif">Editorial</option>
          <option value="sans">Sans</option>
          <option value="mono">Mono</option>
        </select>

        <select
          value={fontSize}
          onChange={(e) => setFontSize(Number(e.target.value))}
          title="Tamanho da fonte"
          aria-label="Tamanho da fonte"
          className="px-1.5 py-1 text-[11px] font-mono rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
        >
          {[13, 14, 15, 16, 18, 20, 22].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <div className="w-px h-4 bg-[var(--cg-border)] mx-0.5" />

        {/* Styles */}
        {(
          [
            { type: 'paragraph', icon: FileText, title: 'Parágrafo' },
            { type: 'h1', icon: Heading1, title: 'Título 1' },
            { type: 'h2', icon: Heading2, title: 'Título 2' },
            { type: 'h3', icon: Heading3, title: 'Título 3' },
            { type: 'quote', icon: Quote, title: 'Citação' },
            { type: 'callout', icon: Lightbulb, title: 'Callout' },
          ] as Array<{ type: BlockType; icon: typeof FileText; title: string }>
        ).map(({ type, icon: Icon, title: t }) => (
          <button
            key={type}
            type="button"
            onClick={() => setActiveBlockType(type)}
            title={t}
            aria-label={t}
            className={`p-1.5 rounded transition-colors ${
              activeBlock?.type === type
                ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        ))}

        <div className="w-px h-4 bg-[var(--cg-border)] mx-0.5" />

        {/* Inline formatting */}
        <button
          type="button"
          onClick={() => wrapSelection('**')}
          title="Negrito (**texto**)"
          aria-label="Negrito"
          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => wrapSelection('*')}
          title="Itálico (*texto*)"
          aria-label="Itálico"
          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => wrapSelection('__')}
          title="Sublinhado (__texto__)"
          aria-label="Sublinhado"
          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => wrapSelection('`')}
          title="Código"
          aria-label="Código"
          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]"
        >
          <Code className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-[var(--cg-border)] mx-0.5" />

        {/* Alignment */}
        {(
          [
            { id: 'left', icon: AlignLeft, title: 'Esquerda' },
            { id: 'center', icon: AlignCenter, title: 'Centralizar' },
            { id: 'right', icon: AlignRight, title: 'Direita' },
          ] as Array<{ id: TextAlign; icon: typeof AlignLeft; title: string }>
        ).map(({ id, icon: Icon, title: t }) => (
          <button
            key={id}
            type="button"
            onClick={() => setAlign(id)}
            title={t}
            aria-label={t}
            className={`p-1.5 rounded ${
              align === id
                ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        ))}

        <div className="w-px h-4 bg-[var(--cg-border)] mx-0.5" />

        {/* Insert lists / table / divider */}
        <button
          type="button"
          onClick={() => insertBlockAfter(activeBlock?.id || null, 'bullet')}
          title="Lista"
          aria-label="Inserir lista"
          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => insertBlockAfter(activeBlock?.id || null, 'numbered')}
          title="Lista numerada"
          aria-label="Inserir lista numerada"
          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => insertBlockAfter(activeBlock?.id || null, 'task')}
          title="Tarefa"
          aria-label="Inserir tarefa"
          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]"
        >
          <CheckSquare className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => insertBlockAfter(activeBlock?.id || null, 'table')}
          title="Tabela"
          aria-label="Inserir tabela"
          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]"
        >
          <Table2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => insertBlockAfter(activeBlock?.id || null, 'divider')}
          title="Linha divisória"
          aria-label="Inserir divisória"
          className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        {/* Right utilities */}
        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            onClick={toggleFocusMode}
            title={focusMode ? 'Sair do Modo Foco / Máquina de Escrever' : 'Modo Foco / Máquina de Escrever'}
            aria-label="Alternar Modo Foco"
            aria-pressed={focusMode}
            className={`inline-flex items-center gap-1 px-2 py-1 mr-1 rounded text-[11px] font-medium transition-colors ${
              focusMode
                ? 'bg-[var(--cg-accent)] text-white shadow-sm'
                : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04]'
            }`}
          >
            <Focus className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Foco</span>
          </button>

          <select
            value={pageWidth}
            onChange={(e) => setPageWidth(e.target.value as PageWidth)}
            title="Largura da página"
            aria-label="Largura da página"
            className="hidden md:block px-1.5 py-1 text-[11px] rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] mr-1"
          >
            <option value="estreito">Estreita</option>
            <option value="a4">A4</option>
            <option value="largo">Larga</option>
          </select>

          <button
            type="button"
            onClick={() => setTemplatesOpen((v) => !v)}
            title="Templates prontos de 1 clique"
            aria-label="Templates prontos"
            className={`inline-flex items-center gap-1 px-1.5 py-1 rounded text-[11px] ${
              templatesOpen
                ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Templates</span>
          </button>

          <button
            type="button"
            onClick={() => setFindOpen((v) => !v)}
            title="Localizar e substituir"
            aria-label="Localizar e substituir"
            className={`p-1.5 rounded ${
              findOpen ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]' : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen((v) => !v)}
            title="Comentários de revisão"
            aria-label="Comentários de revisão"
            className={`p-1.5 rounded ${
              commentsOpen ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]' : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => importRef.current?.click()}
            title="Importar .md ou .txt"
            aria-label="Importar texto"
            className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".md,.txt,.markdown"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportTextFile(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => void handleExportDocx()}
            title="Exportar Word (.docx)"
            aria-label="Exportar .docx"
            className="px-2 py-1 text-[11px] font-mono rounded bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] hover:bg-[var(--cg-accent)] hover:text-white transition-colors"
          >
            .docx
          </button>
          <button
            type="button"
            onClick={handleExportHtml}
            title="Exportar HTML"
            aria-label="Exportar .html"
            className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            title="Exportar Markdown (.md)"
            aria-label="Exportar .md"
            className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
          >
            <FileDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            title="Imprimir / PDF"
            aria-label="Imprimir"
            className="hidden sm:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 1-Click Editorial Templates Bar */}
      {templatesOpen && (
        <div className="px-4 py-2 border-b border-[var(--cg-border)] bg-[#141820] flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)] mr-1">
            Templates (1 clique):
          </span>
          {EDITORIAL_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyEditorialTemplate(tpl)}
              title={tpl.description}
              className="px-2.5 py-1 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] hover:text-[var(--cg-accent-text)] transition-colors"
            >
              {tpl.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setTemplatesOpen(false)}
            aria-label="Fechar templates"
            className="ml-auto p-1 text-[var(--cg-ink-muted)] hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Find & Replace bar */}
      {findOpen && (
        <div className="px-4 py-2 border-b border-[var(--cg-border)] bg-[#141820] flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="Localizar"
            aria-label="Localizar texto"
            className="px-2.5 py-1 rounded bg-[#0E1116] border border-[var(--cg-border)] text-[var(--cg-ink)] w-44"
          />
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Substituir por"
            aria-label="Substituir texto"
            className="px-2.5 py-1 rounded bg-[#0E1116] border border-[var(--cg-border)] text-[var(--cg-ink)] w-44"
          />
          <button
            type="button"
            onClick={handleReplaceAll}
            title="Substituir tudo"
            aria-label="Substituir tudo"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--cg-accent)] text-white"
          >
            <Replace className="w-3 h-3" />
            <span>Tudo</span>
          </button>
          <span className="font-mono text-[11px] text-[var(--cg-ink-muted)] tabular-nums">
            {matchCount}
          </span>
          <button
            type="button"
            onClick={() => setFindOpen(false)}
            aria-label="Fechar busca"
            className="ml-auto p-1 text-[var(--cg-ink-muted)] hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* A4 Dark Sheet + optional comments */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div
          onContextMenu={handleEditorContextMenu}
          className={`flex-1 overflow-y-auto px-4 sm:px-8 transition-all duration-200 ${
            focusMode ? 'py-[30vh] bg-[#080A0E]' : 'py-6 sm:py-10'
          }`}
        >
          <div
            className={`mx-auto ${widthClass} min-h-[780px] rounded-xl bg-[#131720] border shadow-2xl px-6 sm:px-14 py-10 sm:py-14 space-y-3 transition-colors duration-200 ${
              focusMode ? 'border-[#1E2532] bg-[#0F131B]' : 'border-[#242B38]'
            } ${fontClass} ${alignClass}`}
            style={{ fontSize: `${fontSize}px` }}
          >
            <input
              type="text"
              value={title}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="Sem título"
              aria-label="Título do documento"
              className={`w-full bg-transparent text-3xl font-semibold text-[#F8FAFC] focus:outline-none pb-1 transition-opacity duration-200 ${
                focusMode ? 'opacity-50 focus:opacity-100' : 'opacity-100'
              } ${alignClass}`}
            />
            {subtitle && (
              <div
                className={`text-xs font-mono text-[#64748B] pb-4 border-b border-white/[0.06] transition-opacity duration-200 ${
                  focusMode ? 'opacity-35' : 'opacity-100'
                }`}
              >
                {subtitle}
              </div>
            )}

            <div className="space-y-2 pt-2">
              {blocks.map((block, index) => {
                const isFocusedBlock = activeBlock?.id === block.id;
                const dimBlockClass = focusMode
                  ? isFocusedBlock
                    ? 'opacity-100 ring-1 ring-[var(--cg-accent)]/25 bg-white/[0.015] rounded-lg px-2 py-1 -mx-2 transition-all duration-200'
                    : 'opacity-25 hover:opacity-75 transition-opacity duration-200'
                  : '';

                if (block.type === 'divider') {
                  return (
                    <div
                      key={block.id}
                      ref={(el) => {
                        blockWrapperRefs.current[block.id] = el;
                      }}
                      onClick={() => setFocusedId(block.id)}
                      className={`group relative py-3 flex items-center ${dimBlockClass}`}
                    >
                      <hr className="w-full border-white/15" />
                      <button
                        type="button"
                        onClick={() => removeBlock(block.id)}
                        aria-label="Remover divisória"
                        className="opacity-0 group-hover:opacity-100 ml-2 text-[#64748B] hover:text-[#FCA5A5]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                }

                if (block.type === 'table' && block.tableData) {
                  const rows = block.tableData;
                  return (
                    <div
                      key={block.id}
                      ref={(el) => {
                        blockWrapperRefs.current[block.id] = el;
                      }}
                      onClick={() => setFocusedId(block.id)}
                      className={`my-3 overflow-x-auto group relative ${dimBlockClass}`}
                    >
                      <table className="w-full border-collapse text-xs font-sans">
                        <tbody>
                          {rows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`border border-[#2A3242] p-0 ${
                                    rIdx === 0 ? 'bg-[#1B2230] font-semibold' : ''
                                  }`}
                                >
                                  <input
                                    type="text"
                                    value={cell}
                                    onFocus={() => setFocusedId(block.id)}
                                    onChange={(e) => {
                                      const nextRows = rows.map((r, ri) =>
                                        ri === rIdx
                                          ? r.map((c, ci) => (ci === cIdx ? e.target.value : c))
                                          : r
                                      );
                                      updateBlock(block.id, { tableData: nextRows });
                                    }}
                                    className="w-full px-2.5 py-1.5 bg-transparent text-[#EDF2F7] focus:outline-none focus:bg-white/[0.03]"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="flex items-center gap-2 mt-1 text-[11px] font-sans text-[#64748B]">
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, {
                              tableData: [...rows, new Array(rows[0]?.length || 2).fill('')],
                            })
                          }
                          className="hover:text-white"
                        >
                          + linha
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, {
                              tableData: rows.map((r) => [...r, '']),
                            })
                          }
                          className="hover:text-white"
                        >
                          + coluna
                        </button>
                        <button
                          type="button"
                          onClick={() => removeBlock(block.id)}
                          className="ml-auto hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                }

                const textStyle =
                  block.type === 'h1'
                    ? 'text-2xl font-semibold text-[#F8FAFC] pt-3'
                    : block.type === 'h2'
                    ? 'text-xl font-semibold text-[#F1F5F9] pt-2'
                    : block.type === 'h3'
                    ? 'text-lg font-medium text-[#E2E8F0] pt-1'
                    : block.type === 'quote'
                    ? 'pl-4 border-l-2 border-[var(--cg-accent)]/60 italic text-[#CBD5E1]'
                    : block.type === 'callout'
                    ? 'px-3.5 py-2.5 rounded-lg bg-[var(--cg-accent-soft)]/35 border border-[var(--cg-accent)]/35 border-l-4 border-l-[var(--cg-accent)] text-[#E2E8F0] leading-[1.65]'
                    : block.type === 'code'
                    ? 'font-mono text-xs bg-[#0E1116] p-3 rounded-lg border border-[#242B38] text-[#93C5FD]'
                    : 'text-[#E2E8F0] leading-[1.75]';

                const showSlashForBlock =
                  slashMenu?.blockId === block.id && filteredSlashCommands.length > 0;
                const showWikiForBlock =
                  !showSlashForBlock &&
                  wikiMenu?.blockId === block.id &&
                  wikiSuggestions.length > 0;

                return (
                  <div
                    key={block.id}
                    ref={(el) => {
                      blockWrapperRefs.current[block.id] = el;
                    }}
                    className={`group relative flex items-start gap-2 ${dimBlockClass}`}
                  >
                    {block.type === 'bullet' && (
                      <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[var(--cg-accent-text)] shrink-0" />
                    )}
                    {block.type === 'numbered' && (
                      <span className="mt-1 text-xs font-mono text-[#64748B] shrink-0 w-4">
                        {index + 1}.
                      </span>
                    )}
                    {block.type === 'task' && (
                      <input
                        type="checkbox"
                        checked={Boolean(block.checked)}
                        onChange={(e) => updateBlock(block.id, { checked: e.target.checked })}
                        className="mt-2 accent-[var(--cg-accent)] shrink-0"
                      />
                    )}
                    {block.type === 'callout' && (
                      <Lightbulb className="w-4 h-4 mt-3 text-[var(--cg-accent-text)] shrink-0" />
                    )}
                    <textarea
                      ref={(el) => {
                        inputRefs.current[block.id] = el;
                        if (el) {
                          el.style.height = 'auto';
                          el.style.height = `${el.scrollHeight}px`;
                        }
                      }}
                      rows={1}
                      value={block.content}
                      onFocus={() => setFocusedId(block.id)}
                      onClick={(e) => {
                        const target = e.currentTarget;
                        detectWikiTrigger(block.id, target.value, target.selectionStart ?? target.value.length);
                      }}
                      onChange={(e) => handleBlockContentChange(block, e.target.value, e.target)}
                      onKeyDown={(e) => {
                        if (showSlashForBlock) {
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setSlashIndex((i) => (i + 1) % filteredSlashCommands.length);
                            return;
                          }
                          if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setSlashIndex(
                              (i) => (i - 1 + filteredSlashCommands.length) % filteredSlashCommands.length
                            );
                            return;
                          }
                          if (e.key === 'Enter' || e.key === 'Tab') {
                            e.preventDefault();
                            const chosen =
                              filteredSlashCommands[slashIndex] || filteredSlashCommands[0];
                            if (chosen) applySlashCommand(block.id, chosen);
                            return;
                          }
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            setSlashMenu(null);
                            return;
                          }
                        }

                        if (showWikiForBlock) {
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setWikiIndex((i) => (i + 1) % wikiSuggestions.length);
                            return;
                          }
                          if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setWikiIndex(
                              (i) => (i - 1 + wikiSuggestions.length) % wikiSuggestions.length
                            );
                            return;
                          }
                          if (e.key === 'Enter' || e.key === 'Tab') {
                            e.preventDefault();
                            const chosen = wikiSuggestions[wikiIndex] || wikiSuggestions[0];
                            if (chosen) applyWikiSuggestion(block, chosen);
                            return;
                          }
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            setWikiMenu(null);
                            return;
                          }
                        }

                        if (e.key === 'Enter' && !e.shiftKey && block.type !== 'code') {
                          e.preventDefault();
                          insertBlockAfter(
                            block.id,
                            block.type === 'bullet' || block.type === 'numbered' || block.type === 'task'
                              ? block.type
                              : 'paragraph'
                          );
                        } else if (e.key === 'Backspace' && !block.content && blocks.length > 1) {
                          e.preventDefault();
                          removeBlock(block.id);
                        }
                      }}
                      placeholder={
                        index === 0
                          ? 'Escreva, digite / para comandos ou [[ para vincular...'
                          : isFocusedBlock
                          ? 'Digite / para blocos ou [[ para wiki-link...'
                          : ''
                      }
                      className={`flex-1 bg-transparent resize-none overflow-hidden focus:outline-none ${textStyle} ${alignClass} ${
                        block.type === 'task' && block.checked ? 'line-through opacity-55' : ''
                      }`}
                    />

                    {/* Slash Command Menu Popover */}
                    {showSlashForBlock && (
                      <div
                        role="listbox"
                        aria-label="Comandos de bloco"
                        className="absolute left-0 top-full mt-1.5 z-40 w-72 max-h-72 overflow-y-auto rounded-xl border border-[#2C3546] bg-[#141923] shadow-2xl p-1.5 font-sans text-left"
                      >
                        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center justify-between">
                          <span>Inserir bloco</span>
                          <span className="font-mono">↑↓ · Enter · Esc</span>
                        </div>
                        {filteredSlashCommands.map((cmd, idx) => {
                          const Icon = cmd.icon;
                          const isActive = idx === slashIndex;
                          return (
                            <button
                              key={cmd.type}
                              type="button"
                              role="option"
                              aria-selected={isActive}
                              onMouseEnter={() => setSlashIndex(idx)}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                applySlashCommand(block.id, cmd);
                              }}
                              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                                isActive
                                  ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-ink)]'
                                  : 'text-[#CBD5E1] hover:bg-white/[0.04]'
                              }`}
                            >
                              <div className="w-7 h-7 rounded-md bg-[#0E121A] border border-white/10 flex items-center justify-center shrink-0">
                                <Icon className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-medium truncate">{cmd.label}</div>
                                <div className="text-[10px] text-[#64748B] truncate">
                                  {cmd.description}
                                </div>
                              </div>
                              {cmd.shortcut && (
                                <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-mono text-[#94A3B8] shrink-0">
                                  {cmd.shortcut.trim()}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Wiki-Link Autocomplete Popover */}
                    {showWikiForBlock && (
                      <div
                        role="listbox"
                        aria-label="Sugestões de wiki-link"
                        className="absolute left-0 top-full mt-1.5 z-40 w-80 max-h-64 overflow-y-auto rounded-xl border border-[#2C3546] bg-[#141923] shadow-2xl p-1.5 font-sans text-left"
                      >
                        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center justify-between">
                          <span className="inline-flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-[var(--cg-accent-text)]" />
                            <span>Wiki-Link [[...]]</span>
                          </span>
                          <span className="font-mono">Enter / Tab</span>
                        </div>
                        {wikiSuggestions.map((asset, idx) => {
                          const isActive = idx === wikiIndex;
                          return (
                            <button
                              key={`${asset.kind}_${asset.id}`}
                              type="button"
                              role="option"
                              aria-selected={isActive}
                              onMouseEnter={() => setWikiIndex(idx)}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                applyWikiSuggestion(block, asset);
                              }}
                              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                                isActive
                                  ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-ink)]'
                                  : 'text-[#CBD5E1] hover:bg-white/[0.04]'
                              }`}
                            >
                              <AssetKindIcon kind={asset.kind} />
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-medium truncate">{asset.label}</div>
                                {asset.subtitle && (
                                  <div className="text-[10px] text-[#64748B] truncate">
                                    {asset.subtitle}
                                  </div>
                                )}
                              </div>
                              <span className="text-[10px] font-mono text-[#64748B] uppercase shrink-0">
                                {asset.kind}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Detected [[wiki-links]] with hover preview popover */}
                    {(() => {
                      const detectedLinks = extractWikiLinks(block.content || '');
                      if (detectedLinks.length === 0) return null;
                      return (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 font-sans">
                          {detectedLinks.map((linkLabel) => {
                            const norm = normalizeSearchStr(linkLabel);
                            const matchedAsset = wikiAssets.find(
                              (a) => normalizeSearchStr(a.label) === norm
                            );
                            const mentionCount = blocks.reduce(
                              (acc, b) =>
                                acc +
                                (extractWikiLinks(b.content || '').some(
                                  (lbl) => normalizeSearchStr(lbl) === norm
                                )
                                  ? 1
                                  : 0),
                              0
                            );
                            const isHovered =
                              hoveredWiki?.blockId === block.id && hoveredWiki.label === linkLabel;
                            return (
                              <span
                                key={linkLabel}
                                onMouseEnter={() =>
                                  setHoveredWiki({ blockId: block.id, label: linkLabel })
                                }
                                onMouseLeave={() =>
                                  setHoveredWiki((prev) =>
                                    prev && prev.blockId === block.id && prev.label === linkLabel
                                      ? null
                                      : prev
                                  )
                                }
                                className="relative inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] bg-[var(--cg-accent-soft)]/70 border border-[var(--cg-accent)]/30 text-[var(--cg-accent-text)] cursor-help"
                              >
                                {matchedAsset ? (
                                  <AssetKindIcon kind={matchedAsset.kind} />
                                ) : (
                                  <Link2 className="w-3 h-3 shrink-0 opacity-75" />
                                )}
                                <span>[[{linkLabel}]]</span>

                                {isHovered && (
                                  <div className="absolute left-0 bottom-full mb-1.5 z-50 w-64 rounded-xl border border-[#2C3546] bg-[#141923] shadow-2xl p-2.5 text-left pointer-events-none">
                                    <div className="flex items-center gap-2">
                                      {matchedAsset ? (
                                        <AssetKindIcon kind={matchedAsset.kind} />
                                      ) : (
                                        <Link2 className="w-3.5 h-3.5 text-[var(--cg-accent-text)] shrink-0" />
                                      )}
                                      <span className="text-xs font-semibold text-[#F8FAFC] truncate">
                                        {matchedAsset ? matchedAsset.label : linkLabel}
                                      </span>
                                      <span className="ml-auto text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/[0.06] text-[#94A3B8]">
                                        {matchedAsset ? matchedAsset.kind : 'novo'}
                                      </span>
                                    </div>
                                    <div className="mt-1.5 text-[11px] text-[#94A3B8] leading-snug">
                                      {matchedAsset?.subtitle
                                        ? matchedAsset.subtitle
                                        : matchedAsset
                                        ? 'Referência vinculada neste projeto.'
                                        : 'Vínculo editorial detectado (sem registro correspondente ainda).'}
                                    </div>
                                    <div className="mt-1.5 pt-1.5 border-t border-white/[0.06] text-[10px] font-mono text-[#64748B]">
                                      {mentionCount}{' '}
                                      {mentionCount === 1
                                        ? 'menção neste texto'
                                        : 'menções neste texto'}
                                    </div>
                                  </div>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => insertBlockAfter(blocks[blocks.length - 1]?.id || null, 'paragraph')}
                title="Novo parágrafo"
                aria-label="Novo parágrafo"
                className={`mt-4 inline-flex items-center gap-1 text-xs font-sans text-[#64748B] hover:text-[#CBD5E1] transition-opacity ${
                  focusMode ? 'opacity-20 hover:opacity-100' : 'opacity-100'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Review comments drawer */}
        {commentsOpen && (
          <aside className="w-64 shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-col">
            <div className="px-3 py-2.5 border-b border-[var(--cg-border)] flex items-center justify-between text-xs font-medium">
              <span>Revisão</span>
              <button
                type="button"
                onClick={() => setCommentsOpen(false)}
                aria-label="Fechar revisão"
                className="text-[var(--cg-ink-muted)] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!commentDraft.trim()) return;
                setComments((prev) => [
                  {
                    id: generateId('cmt'),
                    blockId: activeBlock?.id,
                    text: commentDraft.trim(),
                    createdAt: new Date().toISOString(),
                  },
                  ...prev,
                ]);
                setCommentDraft('');
              }}
              className="p-2.5 border-b border-[var(--cg-border)] space-y-2"
            >
              <textarea
                rows={2}
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Comentário..."
                className="w-full px-2 py-1.5 text-xs rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] resize-none"
              />
              <button
                type="submit"
                className="w-full py-1 text-[11px] font-medium rounded bg-[var(--cg-accent)] text-white"
              >
                Adicionar
              </button>
            </form>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className={`p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs space-y-1 ${
                    c.resolved ? 'opacity-50 line-through' : ''
                  }`}
                >
                  <div>{c.text}</div>
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setComments((prev) =>
                          prev.map((x) => (x.id === c.id ? { ...x, resolved: !x.resolved } : x))
                        )
                      }
                      aria-label="Resolver"
                      className="p-0.5 text-[#4ADE80]"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setComments((prev) => prev.filter((x) => x.id !== c.id))}
                      aria-label="Remover"
                      className="p-0.5 text-[#94A3B8] hover:text-[#FCA5A5]"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      {/* Editorial Status Bar */}
      <div
        className={`h-7 px-4 border-t border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-3 text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)] shrink-0 transition-opacity duration-200 ${
          focusMode ? 'opacity-40 hover:opacity-100' : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 truncate">
          <span className="text-[var(--cg-ink)] font-medium">WordCraft</span>
          {focusMode && (
            <span className="px-1.5 py-0.2 rounded bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] text-[10px]">
              Modo Foco
            </span>
          )}
          <span className="hidden md:inline opacity-65">
            / comandos · # ## ### - &gt; [] · [[ links
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {/* Configurable Daily Word Goal + Progress Bar */}
          <div className="flex items-center gap-1.5" title="Meta diária de palavras (clique para editar)">
            <Target className="w-3 h-3 text-[var(--cg-accent-text)] shrink-0" />
            {editingGoal ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveDailyWordGoal(goalDraft);
                }}
                className="inline-flex items-center gap-1"
              >
                <input
                  autoFocus
                  type="number"
                  min={50}
                  max={50000}
                  step={50}
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  onBlur={() => saveDailyWordGoal(goalDraft)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setGoalDraft(String(dailyWordGoal));
                      setEditingGoal(false);
                    }
                  }}
                  aria-label="Meta diária de palavras"
                  className="w-16 px-1 py-0.2 rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-accent)] text-[var(--cg-ink)] text-[10px] outline-none"
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGoalDraft(String(dailyWordGoal));
                  setEditingGoal(true);
                }}
                className="inline-flex items-center gap-1.5 hover:text-[var(--cg-ink)] transition-colors"
              >
                <span>
                  {stats.words}/{dailyWordGoal}
                </span>
                <span className="w-16 h-1.5 rounded-full bg-white/10 overflow-hidden inline-block">
                  <span
                    className={`block h-full rounded-full transition-all duration-300 ${
                      wordGoalPct >= 100 ? 'bg-emerald-400' : 'bg-[var(--cg-accent)]'
                    }`}
                    style={{ width: `${wordGoalPct}%` }}
                  />
                </span>
                <span className={wordGoalPct >= 100 ? 'text-emerald-400 font-semibold' : ''}>
                  {wordGoalPct}%
                </span>
              </button>
            )}
          </div>
          <span className="opacity-40">·</span>
          <span>{stats.words} palavras</span>
          <span className="opacity-40">·</span>
          <span>{stats.chars} car.</span>
          <span className="opacity-40">·</span>
          <span title="Estimativa de ~250 palavras por página">
            ~{estimatedPages} {estimatedPages === 1 ? 'pág.' : 'págs.'}
          </span>
          <span className="opacity-40">·</span>
          <span title="Tempo estimado de leitura (~200 palavras/min)">
            ~{estimatedReadingMinutes} min leitura
          </span>
        </div>
      </div>
    </div>
  );
}
