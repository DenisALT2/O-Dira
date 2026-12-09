import type {
  FigNode,
  FigWorkspaceData,
  LibraryBook,
  LibraryFileFormat,
  LibraryWorkspaceData,
  NoteBlock,
  StudioAspectPreset,
  StudioPhotoAdjustments,
  StudioProject,
  StudioVectorShape,
  StudioWorkspaceData,
} from '../types/vault';

// --- Shared factories & normalizers ---

export const LIBRARY_COVER_PALETTE: Array<{ hex: string; label: string }> = [
  { hex: '#1E293B', label: 'Ardósia' },
  { hex: '#1E3A5F', label: 'Cobalto' },
  { hex: '#1B4332', label: 'Bosque' },
  { hex: '#4A2C2A', label: 'Terracota' },
  { hex: '#3B2854', label: 'Ameixa' },
  { hex: '#164E63', label: 'Oceano' },
  { hex: '#42361D', label: 'Âmbar' },
  { hex: '#3F1D38', label: 'Vinho' },
];

export const STUDIO_ASPECT_DIMENSIONS: Record<
  StudioAspectPreset,
  { width: number; height: number; label: string }
> = {
  '1:1': { width: 1080, height: 1080, label: '1:1' },
  '9:16': { width: 1080, height: 1920, label: '9:16' },
  '16:9': { width: 1920, height: 1080, label: '16:9' },
  '4:5': { width: 1080, height: 1350, label: '4:5' },
  A4: { width: 1240, height: 1754, label: 'A4' },
};

export const DEFAULT_PHOTO_ADJUST: StudioPhotoAdjustments = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hue: 0,
  blur: 0,
  sepia: 0,
  grayscale: 0,
  vignette: 0,
  rotate: 0,
  flipH: false,
  flipV: false,
};

export const DEFAULT_VECTOR_SWATCHES = [
  '#3B82F6',
  '#60A5FA',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#EDF2F7',
  '#1B222C',
  '#0E1116',
];

export function createDefaultLibraryData(): LibraryWorkspaceData {
  return {
    books: [],
    shelves: [],
    collections: [],
    readerTheme: 'invertido',
    readerFontSize: 17,
    readerFontFamily: 'serif',
    readerLineHeight: 1.75,
    pdfViewMode: 'single',
  };
}

export function normalizeLibraryData(
  raw?: Partial<LibraryWorkspaceData> | null
): LibraryWorkspaceData {
  const base = createDefaultLibraryData();
  if (!raw || typeof raw !== 'object') return base;
  const theme = raw.readerTheme;
  const family = raw.readerFontFamily;
  const pdfMode = raw.pdfViewMode;
  return {
    books: Array.isArray(raw.books) ? raw.books : [],
    shelves: Array.isArray(raw.shelves) ? raw.shelves : [],
    collections: Array.isArray(raw.collections) ? raw.collections : [],
    readerTheme:
      theme === 'escuro' ||
      theme === 'invertido' ||
      theme === 'sepia' ||
      theme === 'original' ||
      theme === 'oled'
        ? theme
        : 'invertido',
    readerFontSize:
      typeof raw.readerFontSize === 'number'
        ? Math.max(12, Math.min(28, raw.readerFontSize))
        : 17,
    readerFontFamily:
      family === 'serif' || family === 'sans' || family === 'mono' ? family : 'serif',
    readerLineHeight:
      typeof raw.readerLineHeight === 'number'
        ? Math.max(1.2, Math.min(2.4, raw.readerLineHeight))
        : 1.75,
    pdfViewMode:
      pdfMode === 'single' || pdfMode === 'scroll' || pdfMode === 'spread' ? pdfMode : 'single',
  };
}

export function createDefaultFigData(): FigWorkspaceData {
  const pageId = 'fig_page_1';
  return {
    activePageId: pageId,
    pages: [
      {
        id: pageId,
        name: 'Página 1',
        nodes: [
          {
            id: 'fig_frame_start',
            name: 'Tela inicial',
            kind: 'frame',
            x: 120,
            y: 90,
            width: 390,
            height: 680,
            fill: '#141923',
            stroke: '#2A3342',
            strokeWidth: 1,
            radius: 20,
            opacity: 1,
            rotation: 0,
            visible: true,
            locked: false,
            autoLayout: 'none',
            gap: 12,
            padding: 20,
          },
        ],
      },
    ],
  };
}

export function normalizeFigData(raw?: Partial<FigWorkspaceData> | null): FigWorkspaceData {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.pages) || raw.pages.length === 0) {
    return createDefaultFigData();
  }
  const active = raw.pages.some((p) => p.id === raw.activePageId)
    ? (raw.activePageId as string)
    : raw.pages[0].id;
  return {
    pages: raw.pages.map((p) => ({
      id: p.id,
      name: p.name || 'Página',
      nodes: Array.isArray(p.nodes) ? p.nodes : [],
    })),
    activePageId: active,
  };
}

export function createStudioProject(
  id: string,
  name = 'Sem título',
  aspect: StudioAspectPreset = '1:1'
): StudioProject {
  const dim = STUDIO_ASPECT_DIMENSIONS[aspect] || STUDIO_ASPECT_DIMENSIONS['1:1'];
  return {
    id,
    name,
    aspect,
    width: dim.width,
    height: dim.height,
    activeTab: 'photo',
    bgColor: '#121720',
    photoAdjust: { ...DEFAULT_PHOTO_ADJUST },
    photoOverlays: [],
    photoStrokes: [],
    vectorShapes: [],
    vectorSwatches: [...DEFAULT_VECTOR_SWATCHES],
    filmClips: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultStudioData(): StudioWorkspaceData {
  const first = createStudioProject('proj_1', 'Projeto 1', '1:1');
  return {
    activeProjectId: first.id,
    projects: [first],
  };
}

export function normalizeStudioData(
  raw?: Partial<StudioWorkspaceData> | null
): StudioWorkspaceData {
  if (
    !raw ||
    typeof raw !== 'object' ||
    !Array.isArray(raw.projects) ||
    raw.projects.length === 0
  ) {
    return createDefaultStudioData();
  }
  const projects = raw.projects.map((p) => ({
    ...createStudioProject(p.id, p.name, p.aspect || '1:1'),
    ...p,
    photoAdjust: { ...DEFAULT_PHOTO_ADJUST, ...(p.photoAdjust || {}) },
    photoOverlays: Array.isArray(p.photoOverlays) ? p.photoOverlays : [],
    photoStrokes: Array.isArray(p.photoStrokes) ? p.photoStrokes : [],
    vectorShapes: Array.isArray(p.vectorShapes) ? p.vectorShapes : [],
    vectorSwatches:
      Array.isArray(p.vectorSwatches) && p.vectorSwatches.length > 0
        ? p.vectorSwatches
        : [...DEFAULT_VECTOR_SWATCHES],
    filmClips: Array.isArray(p.filmClips) ? p.filmClips : [],
  }));
  const active = projects.some((p) => p.id === raw.activeProjectId)
    ? (raw.activeProjectId as string)
    : projects[0].id;
  return { projects, activeProjectId: active };
}

// --- Biblioteca helpers ---

export function detectLibraryFormat(fileName: string, mimeType = ''): LibraryFileFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') return 'pdf';
  if (lower.endsWith('.epub') || mimeType === 'application/epub+zip') return 'epub';
  if (lower.endsWith('.md') || lower.endsWith('.markdown') || mimeType === 'text/markdown') {
    return 'md';
  }
  if (lower.endsWith('.txt') || mimeType.startsWith('text/plain')) return 'txt';
  return null;
}

export function computeBookProgress(book: Pick<LibraryBook, 'currentUnit' | 'totalUnits'>): number {
  const total = Math.max(1, book.totalUnits || 1);
  const current = Math.max(0, Math.min(total, book.currentUnit || 0));
  if (total === 1 && current <= 1) return current === 1 ? 100 : 0;
  return Math.round((current / total) * 100);
}

export function extractSafeReaderParagraphs(rawHtml: string): Array<{
  kind: 'h1' | 'h2' | 'h3' | 'quote' | 'p';
  text: string;
}> {
  if (!rawHtml) return [];
  // Strip dangerous/non-content elements completely before converting tags to structured blocks
  const stripped = rawHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, ' ')
    .replace(/<embed\b[^>]*\/?>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, ' ')
    .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/javascript:/gi, '');

  const decodeEntities = (s: string) =>
    s
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&#(\d+);/g, (_, code) => {
        const n = Number(code);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
      })
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
        const n = parseInt(hex, 16);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
      });

  const blocks: Array<{ kind: 'h1' | 'h2' | 'h3' | 'quote' | 'p'; text: string }> = [];
  const blockRegex = /<(h1|h2|h3|h4|blockquote|p|li|div)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(stripped)) !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2];
    // Avoid duplicating outer wrapper divs that contain nested paragraphs
    if (tag === 'div' && /<(p|h1|h2|h3|blockquote|li|div)\b/i.test(inner)) continue;
    const text = decodeEntities(inner.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!text) continue;
    const kind: 'h1' | 'h2' | 'h3' | 'quote' | 'p' =
      tag === 'h1'
        ? 'h1'
        : tag === 'h2'
        ? 'h2'
        : tag === 'h3' || tag === 'h4'
        ? 'h3'
        : tag === 'blockquote'
        ? 'quote'
        : 'p';
    blocks.push({ kind, text });
  }

  if (blocks.length === 0) {
    const plain = decodeEntities(stripped.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
      .split(/\n{2,}/)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    return plain.map((text) => ({ kind: 'p' as const, text }));
  }

  return blocks;
}

export function serializeBookNotesToMarkdown(book: LibraryBook): string {
  const lines: string[] = [
    `# ${book.title}`,
    book.author ? `Autor: ${book.author}` : '',
    `Formato: ${book.format.toUpperCase()} · Progresso: ${book.currentUnit}/${book.totalUnits} (${computeBookProgress(book)}%)`,
    '',
  ].filter((l) => l !== '');

  if (book.bookmarks.length > 0) {
    lines.push('', '## Marcadores');
    for (const bm of book.bookmarks) {
      lines.push(`- ${book.format === 'pdf' ? 'Pág.' : 'Cap.'} ${bm.unit}: ${bm.label}`);
    }
  }
  if (book.annotations.length > 0) {
    lines.push('', '## Anotações');
    for (const ann of book.annotations) {
      lines.push(`### ${book.format === 'pdf' ? 'Página' : 'Capítulo'} ${ann.unit}`);
      if (ann.quote) lines.push(`> ${ann.quote}`);
      lines.push(ann.note, '');
    }
  }
  return lines.join('\n');
}

// --- WordCraft helpers (stats, HTML & real .docx OOXML export) ---

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function computeDocumentStats(title: string, blocks: NoteBlock[]): {
  words: number;
  chars: number;
  readingMinutes: number;
} {
  const parts = [title, ...blocks.map((b) => b.content || '')];
  for (const b of blocks) {
    if (b.tableData) {
      for (const row of b.tableData) parts.push(row.join(' '));
    }
  }
  const full = parts.join(' ').trim();
  const words = full ? full.split(/\s+/).filter(Boolean).length : 0;
  const chars = parts.join('').length;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  return { words, chars, readingMinutes };
}

export function buildWordDocumentXml(title: string, blocks: NoteBlock[]): string {
  const paras: string[] = [];

  const makeRun = (text: string, opts?: { bold?: boolean; italic?: boolean; size?: number; color?: string }) => {
    const rPr: string[] = [];
    if (opts?.bold) rPr.push('<w:b/>');
    if (opts?.italic) rPr.push('<w:i/>');
    if (opts?.size) rPr.push(`<w:sz w:val="${opts.size * 2}"/><w:szCs w:val="${opts.size * 2}"/>`);
    if (opts?.color) rPr.push(`<w:color w:val="${opts.color.replace('#', '')}"/>`);
    return `<w:r>${rPr.length ? `<w:rPr>${rPr.join('')}</w:rPr>` : ''}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
  };

  // Document title
  paras.push(
    `<w:p><w:pPr><w:spacing w:after="240"/></w:pPr>${makeRun(title || 'Sem título', {
      bold: true,
      size: 22,
    })}</w:p>`
  );

  for (const b of blocks) {
    const clean = (b.content || '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1');
    if (b.type === 'divider') {
      paras.push(
        `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="CCCCCC"/></w:pBdr></w:pPr></w:p>`
      );
    } else if (b.type === 'h1') {
      paras.push(
        `<w:p><w:pPr><w:spacing w:before="260" w:after="120"/></w:pPr>${makeRun(clean, {
          bold: true,
          size: 16,
        })}</w:p>`
      );
    } else if (b.type === 'h2') {
      paras.push(
        `<w:p><w:pPr><w:spacing w:before="220" w:after="100"/></w:pPr>${makeRun(clean, {
          bold: true,
          size: 14,
        })}</w:p>`
      );
    } else if (b.type === 'h3') {
      paras.push(
        `<w:p><w:pPr><w:spacing w:before="180" w:after="80"/></w:pPr>${makeRun(clean, {
          bold: true,
          size: 12,
        })}</w:p>`
      );
    } else if (b.type === 'quote' || b.type === 'callout') {
      paras.push(
        `<w:p><w:pPr><w:ind w:left="480"/><w:spacing w:after="120"/></w:pPr>${makeRun(clean, {
          italic: true,
          size: 11,
          color: '444444',
        })}</w:p>`
      );
    } else if (b.type === 'bullet') {
      paras.push(
        `<w:p><w:pPr><w:ind w:left="${360 + b.indent * 240}"/><w:spacing w:after="80"/></w:pPr>${makeRun(`• ${clean}`, { size: 11 })}</w:p>`
      );
    } else if (b.type === 'numbered') {
      paras.push(
        `<w:p><w:pPr><w:ind w:left="${360 + b.indent * 240}"/><w:spacing w:after="80"/></w:pPr>${makeRun(`- ${clean}`, { size: 11 })}</w:p>`
      );
    } else if (b.type === 'task') {
      const box = b.checked ? '[x]' : '[ ]';
      paras.push(
        `<w:p><w:pPr><w:ind w:left="360"/><w:spacing w:after="80"/></w:pPr>${makeRun(`${box} ${clean}`, { size: 11 })}</w:p>`
      );
    } else if (b.type === 'table' && b.tableData && b.tableData.length > 0) {
      const rows = b.tableData
        .map(
          (row, rIdx) =>
            `<w:tr>${row
              .map(
                (cell) =>
                  `<w:tc><w:p>${makeRun(cell || '', { bold: rIdx === 0, size: 10 })}</w:p></w:tc>`
              )
              .join('')}</w:tr>`
        )
        .join('');
      paras.push(
        `<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="BBBBBB"/><w:bottom w:val="single" w:sz="4" w:color="BBBBBB"/><w:left w:val="single" w:sz="4" w:color="BBBBBB"/><w:right w:val="single" w:sz="4" w:color="BBBBBB"/><w:insideH w:val="single" w:sz="4" w:color="DDDDDD"/><w:insideV w:val="single" w:sz="4" w:color="DDDDDD"/></w:tblBorders></w:tblPr>${rows}</w:tbl>`
      );
    } else {
      paras.push(
        `<w:p><w:pPr><w:spacing w:after="140" w:line="300" w:lineRule="auto"/></w:pPr>${makeRun(clean, { size: 11 })}</w:p>`
      );
    }
  }

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:body>${paras.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body>` +
    `</w:document>`
  );
}

export async function exportBlocksToDocxBlob(title: string, blocks: NoteBlock[]): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
      `</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
      `</Relationships>`
  );
  zip.file('word/document.xml', buildWordDocumentXml(title, blocks));
  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export function buildWordDocumentHtml(title: string, blocks: NoteBlock[]): string {
  const esc = escapeXml;
  const body = blocks
    .map((b) => {
      const c = esc(b.content || '');
      if (b.type === 'h1') return `<h1>${c}</h1>`;
      if (b.type === 'h2') return `<h2>${c}</h2>`;
      if (b.type === 'h3') return `<h3>${c}</h3>`;
      if (b.type === 'quote' || b.type === 'callout') return `<blockquote>${c}</blockquote>`;
      if (b.type === 'bullet') return `<p style="margin-left:${18 + b.indent * 16}px">• ${c}</p>`;
      if (b.type === 'numbered') return `<p style="margin-left:${18 + b.indent * 16}px">- ${c}</p>`;
      if (b.type === 'task') return `<p>${b.checked ? '☑' : '☐'} ${c}</p>`;
      if (b.type === 'code') return `<pre><code>${c}</code></pre>`;
      if (b.type === 'divider') return `<hr/>`;
      if (b.type === 'table' && b.tableData) {
        const rows = b.tableData
          .map((r, i) => `<tr>${r.map((cell) => (i === 0 ? `<th>${esc(cell)}</th>` : `<td>${esc(cell)}</td>`)).join('')}</tr>`)
          .join('');
        return `<table>${rows}</table>`;
      }
      return `<p>${c}</p>`;
    })
    .join('\n');

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title || 'Documento')}</title><style>body{font-family:Georgia,serif;max-width:760px;margin:48px auto;padding:0 24px;line-height:1.7;color:#111}blockquote{border-left:3px solid #666;padding-left:14px;color:#444}table{border-collapse:collapse;width:100%;margin:16px 0}th,td{border:1px solid #ccc;padding:6px 10px;text-align:left}pre{background:#f3f4f6;padding:12px;overflow:auto}</style></head><body><h1>${esc(title || 'Sem título')}</h1>${body}</body></html>`;
}

// --- FigCraft pure geometry & SVG export ---

export function getFigFrameChildIds(nodes: FigNode[], frameId: string): string[] {
  const frame = nodes.find((n) => n.id === frameId && n.kind === 'frame');
  if (!frame) return [];
  return nodes
    .filter((n) => {
      if (n.id === frame.id || n.kind === 'frame') return false;
      const cx = n.x + n.width / 2;
      const cy = n.y + n.height / 2;
      return (
        cx >= frame.x &&
        cx <= frame.x + frame.width &&
        cy >= frame.y &&
        cy <= frame.y + frame.height
      );
    })
    .map((n) => n.id);
}

export function applyFigAutoLayout(nodes: FigNode[], frameId: string): FigNode[] {
  const frame = nodes.find((n) => n.id === frameId && n.kind === 'frame');
  if (!frame || !frame.autoLayout || frame.autoLayout === 'none') return nodes;
  const childIds = new Set(getFigFrameChildIds(nodes, frameId));
  if (childIds.size === 0) return nodes;
  const pad = Math.max(0, frame.padding ?? 16);
  const gap = Math.max(0, frame.gap ?? 12);
  let cursor = frame.autoLayout === 'row' ? frame.x + pad : frame.y + pad;

  return nodes.map((n) => {
    if (!childIds.has(n.id)) return n;
    if (frame.autoLayout === 'row') {
      const updated = { ...n, x: cursor, y: frame.y + pad };
      cursor += n.width + gap;
      return updated;
    }
    const updated = { ...n, x: frame.x + pad, y: cursor };
    cursor += n.height + gap;
    return updated;
  });
}

export function serializeFigNodesToSvg(nodes: FigNode[]): string {
  const visible = nodes.filter((n) => n.visible);
  if (visible.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"></svg>`;
  }
  const minX = Math.min(...visible.map((n) => n.x)) - 20;
  const minY = Math.min(...visible.map((n) => n.y)) - 20;
  const maxX = Math.max(...visible.map((n) => n.x + n.width)) + 20;
  const maxY = Math.max(...visible.map((n) => n.y + n.height)) + 20;
  const w = Math.max(200, Math.round(maxX - minX));
  const h = Math.max(200, Math.round(maxY - minY));

  const els = visible.map((n) => {
    const cx = n.x + n.width / 2;
    const cy = n.y + n.height / 2;
    const rot = n.rotation ? ` transform="rotate(${n.rotation} ${cx} ${cy})"` : '';
    const op = ` opacity="${n.opacity}"`;
    if (n.kind === 'ellipse') {
      return `<ellipse cx="${cx}" cy="${cy}" rx="${n.width / 2}" ry="${n.height / 2}" fill="${escapeXml(n.fill)}" stroke="${escapeXml(n.stroke)}" stroke-width="${n.strokeWidth}"${op}${rot}/>`;
    }
    if (n.kind === 'line') {
      return `<line x1="${n.x}" y1="${cy}" x2="${n.x + n.width}" y2="${cy}" stroke="${escapeXml(n.stroke || n.fill)}" stroke-width="${Math.max(1, n.strokeWidth)}"${op}${rot}/>`;
    }
    if (n.kind === 'text') {
      return `<text x="${n.x}" y="${n.y + (n.fontSize || 16)}" fill="${escapeXml(n.textColor || '#EDF2F7')}" font-size="${n.fontSize || 16}" font-weight="${n.fontWeight || 500}" font-family="sans-serif"${op}${rot}>${escapeXml(n.text || '')}</text>`;
    }
    if (n.kind === 'button') {
      return `<g${op}${rot}><rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${n.radius}" fill="${escapeXml(n.fill)}" stroke="${escapeXml(n.stroke)}" stroke-width="${n.strokeWidth}"/><text x="${cx}" y="${cy + (n.fontSize || 14) * 0.35}" text-anchor="middle" fill="${escapeXml(n.textColor || '#FFFFFF')}" font-size="${n.fontSize || 14}" font-weight="${n.fontWeight || 600}" font-family="sans-serif">${escapeXml(n.text || 'Botão')}</text></g>`;
    }
    return `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${n.radius}" fill="${escapeXml(n.fill)}" stroke="${escapeXml(n.stroke)}" stroke-width="${n.strokeWidth}"${op}${rot}/>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${minX} ${minY} ${w} ${h}">${els.join('')}</svg>`;
}

// --- VectorCraft SVG helpers ---

export function buildPolygonPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sides: number,
  star = false,
  innerRatio = 0.45
): string {
  const count = star ? sides * 2 : sides;
  const clampedRatio = Math.max(0.12, Math.min(0.9, innerRatio));
  const pts: string[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    const scale = star && i % 2 === 1 ? clampedRatio : 1;
    pts.push(`${(cx + Math.cos(angle) * rx * scale).toFixed(1)},${(cy + Math.sin(angle) * ry * scale).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function buildVectorPathD(
  points: Array<{ x: number; y: number }>,
  smooth = false,
  closed = false
): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  if (!smooth || points.length < 3) {
    const segs = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
    return closed ? `${segs.join(' ')} Z` : segs.join(' ');
  }
  // Smooth quadratic midpoint spline (Catmull-like clean SVG path)
  const parts: string[] = [];
  if (closed) {
    const startMidX = (points[points.length - 1].x + points[0].x) / 2;
    const startMidY = (points[points.length - 1].y + points[0].y) / 2;
    parts.push(`M${startMidX.toFixed(1)} ${startMidY.toFixed(1)}`);
    for (let i = 0; i < points.length; i++) {
      const p0 = points[i];
      const p1 = points[(i + 1) % points.length];
      const mx = (p0.x + p1.x) / 2;
      const my = (p0.y + p1.y) / 2;
      parts.push(`Q${p0.x.toFixed(1)} ${p0.y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`);
    }
    parts.push('Z');
    return parts.join(' ');
  }
  parts.push(`M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`);
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i].x + points[i + 1].x) / 2;
    const my = (points[i].y + points[i + 1].y) / 2;
    parts.push(`Q${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`);
  }
  const last = points[points.length - 1];
  parts.push(`L${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
  return parts.join(' ');
}

export function getStrokeDashArray(dash?: 'solid' | 'dashed' | 'dotted', strokeWidth = 4): string | undefined {
  const sw = Math.max(2, strokeWidth);
  if (dash === 'dashed') return `${sw * 3} ${sw * 2}`;
  if (dash === 'dotted') return `1 ${sw * 2}`;
  return undefined;
}

export function serializeVectorShapesToSvg(
  shapes: StudioVectorShape[],
  width: number,
  height: number,
  bgColor: string
): string {
  const els = shapes
    .filter((s) => s.visible !== false)
    .map((s) => {
      const cx = s.x + s.width / 2;
      const cy = s.y + s.height / 2;
      const rot = s.rotation ? ` transform="rotate(${s.rotation} ${cx} ${cy})"` : '';
      const op = ` opacity="${s.opacity}"`;
      const dash = getStrokeDashArray(s.dash, s.strokeWidth);
      const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
      if (s.kind === 'ellipse') {
        return `<ellipse cx="${cx}" cy="${cy}" rx="${s.width / 2}" ry="${s.height / 2}" fill="${escapeXml(s.fill)}" stroke="${escapeXml(s.stroke)}" stroke-width="${s.strokeWidth}"${dashAttr}${op}${rot}/>`;
      }
      if (s.kind === 'star') {
        const pts = buildPolygonPoints(cx, cy, s.width / 2, s.height / 2, s.sides || 5, true, s.innerRadius ?? 0.45);
        return `<polygon points="${pts}" fill="${escapeXml(s.fill)}" stroke="${escapeXml(s.stroke)}" stroke-width="${s.strokeWidth}" stroke-linejoin="round"${dashAttr}${op}${rot}/>`;
      }
      if (s.kind === 'polygon') {
        const pts = buildPolygonPoints(cx, cy, s.width / 2, s.height / 2, s.sides || 6, false);
        return `<polygon points="${pts}" fill="${escapeXml(s.fill)}" stroke="${escapeXml(s.stroke)}" stroke-width="${s.strokeWidth}" stroke-linejoin="round"${dashAttr}${op}${rot}/>`;
      }
      if (s.kind === 'line') {
        return `<line x1="${s.x}" y1="${s.y}" x2="${s.x + s.width}" y2="${s.y + s.height}" stroke="${escapeXml(s.stroke)}" stroke-width="${Math.max(1, s.strokeWidth)}" stroke-linecap="round"${dashAttr}${op}${rot}/>`;
      }
      if (s.kind === 'path' && s.points && s.points.length > 1) {
        const d = buildVectorPathD(s.points, Boolean(s.smooth), Boolean(s.closed));
        const fillVal = s.closed && s.fill && s.fill !== 'none' ? s.fill : 'none';
        return `<path d="${d}" fill="${escapeXml(fillVal)}" stroke="${escapeXml(s.stroke)}" stroke-width="${Math.max(0, s.strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}${op}${rot}/>`;
      }
      if (s.kind === 'text') {
        return `<text x="${s.x}" y="${s.y + (s.fontSize || 42)}" fill="${escapeXml(s.fill)}" font-size="${s.fontSize || 42}" font-weight="${s.fontWeight || 600}" font-family="Plus Jakarta Sans, sans-serif"${op}${rot}>${escapeXml(s.text || '')}</text>`;
      }
      return `<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="${s.radius || 0}" fill="${escapeXml(s.fill)}" stroke="${escapeXml(s.stroke)}" stroke-width="${s.strokeWidth}"${dashAttr}${op}${rot}/>`;
    });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${escapeXml(bgColor)}"/>${els.join('')}</svg>`;
}

// --- SoundCraft pure 16-bit PCM WAV encoder ---

export function encodePcmToWav(
  channels: Float32Array[],
  sampleRate: number
): ArrayBuffer {
  const numChannels = Math.max(1, channels.length);
  const length = channels[0]?.length || 0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] || 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return buffer;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
