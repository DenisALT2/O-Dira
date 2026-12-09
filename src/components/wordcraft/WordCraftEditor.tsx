import { useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  CheckSquare,
  Code,
  FileCode2,
  FileDown,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  MessageSquare,
  Minus,
  Plus,
  Printer,
  Quote,
  Replace,
  Search,
  Table2,
  Trash2,
  Underline,
  Upload,
  X,
} from 'lucide-react';
import type { BlockType, DocComment, NoteBlock } from '../../types/vault';
import {
  buildWordDocumentHtml,
  computeDocumentStats,
  exportBlocksToDocxBlob,
} from '../../utils/craftLogic';
import { triggerBlobDownload } from '../../store/blobDb';
import { triggerFileDownload } from '../../store/vaultDb';
import { generateId } from '../../utils/vaultLogic';

interface WordCraftEditorProps {
  title: string;
  subtitle?: string;
  blocks: NoteBlock[];
  onChangeTitle: (next: string) => void;
  onChangeBlocks: (next: NoteBlock[]) => void;
  onExportMd?: () => void;
  onExitWordCraft?: () => void;
  onNotify?: (msg: string) => void;
}

type TextAlign = 'left' | 'center' | 'right';
type PageWidth = 'a4' | 'largo' | 'estreito';

export function WordCraftEditor({
  title,
  subtitle,
  blocks,
  onChangeTitle,
  onChangeBlocks,
  onExportMd,
  onNotify,
}: WordCraftEditorProps) {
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

  const inputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const importRef = useRef<HTMLInputElement>(null);

  const activeBlock = useMemo(
    () => blocks.find((b) => b.id === focusedId) || blocks[0] || null,
    [blocks, focusedId]
  );

  const stats = useMemo(() => computeDocumentStats(title, blocks), [title, blocks]);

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
      <div className="px-3 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center gap-1 shrink-0">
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
          {onExportMd && (
            <button
              type="button"
              onClick={onExportMd}
              title="Exportar Markdown (.md)"
              aria-label="Exportar .md"
              className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
            >
              <FileDown className="w-3.5 h-3.5" />
            </button>
          )}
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
        <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-10">
          <div
            className={`mx-auto ${widthClass} min-h-[780px] rounded-xl bg-[#131720] border border-[#242B38] shadow-2xl px-6 sm:px-14 py-10 sm:py-14 space-y-3 ${fontClass} ${alignClass}`}
            style={{ fontSize: `${fontSize}px` }}
          >
            <input
              type="text"
              value={title}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="Sem título"
              aria-label="Título do documento"
              className={`w-full bg-transparent text-3xl font-semibold text-[#F8FAFC] focus:outline-none pb-1 ${alignClass}`}
            />
            {subtitle && (
              <div className="text-xs font-mono text-[#64748B] pb-4 border-b border-white/[0.06]">
                {subtitle}
              </div>
            )}

            <div className="space-y-2 pt-2">
              {blocks.map((block, index) => {
                if (block.type === 'divider') {
                  return (
                    <div
                      key={block.id}
                      onClick={() => setFocusedId(block.id)}
                      className="group relative py-3 flex items-center"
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
                    <div key={block.id} className="my-3 overflow-x-auto group relative">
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
                    : block.type === 'quote' || block.type === 'callout'
                    ? 'pl-4 border-l border-[var(--cg-accent)]/60 italic text-[#CBD5E1]'
                    : block.type === 'code'
                    ? 'font-mono text-xs bg-[#0E1116] p-3 rounded-lg border border-[#242B38] text-[#93C5FD]'
                    : 'text-[#E2E8F0] leading-[1.75]';

                return (
                  <div key={block.id} className="group flex items-start gap-2">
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
                      onChange={(e) => {
                        updateBlock(block.id, { content: e.target.value });
                        e.target.style.height = 'auto';
                        e.target.style.height = `${e.target.scrollHeight}px`;
                      }}
                      onKeyDown={(e) => {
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
                      placeholder={index === 0 ? 'Escreva...' : ''}
                      className={`flex-1 bg-transparent resize-none overflow-hidden focus:outline-none ${textStyle} ${alignClass} ${
                        block.type === 'task' && block.checked ? 'line-through opacity-55' : ''
                      }`}
                    />
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => insertBlockAfter(blocks[blocks.length - 1]?.id || null, 'paragraph')}
                title="Novo parágrafo"
                aria-label="Novo parágrafo"
                className="mt-4 inline-flex items-center gap-1 text-xs font-sans text-[#64748B] hover:text-[#CBD5E1]"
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

      {/* Quiet status strip */}
      <div className="h-7 px-4 border-t border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)] shrink-0">
        <span>WordCraft</span>
        <span>
          {stats.words} palavras · {stats.chars} car. · ~{stats.readingMinutes} min
        </span>
      </div>
    </div>
  );
}
