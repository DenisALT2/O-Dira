export interface ParsedMoodPaste {
  kind: 'table' | 'todo' | 'note';
  title: string;
  content: string;
  tableData?: string[][];
  todos?: Array<{ text: string; done: boolean }>;
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function parseHtmlTable(html: string): string[][] | null {
  if (!/<table[\s>]/i.test(html)) return null;
  const rows: string[][] = [];
  const trMatches = html.match(/<tr[\s\S]*?<\/tr>/gi);
  if (!trMatches || trMatches.length === 0) return null;
  for (const tr of trMatches) {
    const cellMatches = tr.match(/<t[hd][\s\S]*?<\/t[hd]>/gi);
    if (!cellMatches || cellMatches.length === 0) continue;
    const cells = cellMatches.map((cell) => stripHtmlTags(cell));
    if (cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
  }
  return rows.length >= 2 ? rows : null;
}

function parseMarkdownTable(text: string): string[][] | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;
  if (!lines[0].includes('|') || !lines[1].includes('|')) return null;
  // Second line should look like markdown separator | --- | --- |
  const sepClean = lines[1].replace(/\|/g, '').trim();
  if (!/^[:\-\s]+$/.test(sepClean)) return null;

  const parseRow = (line: string) =>
    line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());

  const header = parseRow(lines[0]);
  const body = lines.slice(2).filter((l) => l.includes('|')).map(parseRow);
  const all = [header, ...body];
  return all.length >= 2 && header.length >= 2 ? all : null;
}

function parseTsvTable(text: string): string[][] | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;
  const tabCounts = lines.map((l) => (l.match(/\t/g) || []).length);
  if (tabCounts[0] < 1) return null;
  const multiColRows = tabCounts.filter((c) => c >= 1).length;
  if (multiColRows < Math.ceil(lines.length * 0.6)) return null;
  const rows = lines.map((l) => l.split('\t').map((c) => c.trim()));
  const maxCols = Math.max(...rows.map((r) => r.length));
  if (maxCols < 2) return null;
  return rows.map((r) => [...r, ...Array(Math.max(0, maxCols - r.length)).fill('')]);
}

function formatTableAsMarkdown(rows: string[][]): string {
  if (rows.length === 0) return '';
  const cols = Math.max(...rows.map((r) => r.length));
  const norm = rows.map((r) => [...r, ...Array(Math.max(0, cols - r.length)).fill('')]);
  const header = `| ${norm[0].join(' | ')} |`;
  const sep = `| ${norm[0].map(() => '---').join(' | ')} |`;
  const body = norm.slice(1).map((r) => `| ${r.join(' | ')} |`);
  return [header, sep, ...body].join('\n');
}

/**
 * Parses external clipboard payloads (HTML tables from Sheets/Excel/Notion,
 * TSV, Markdown tables, checklists, or plain notes) into MoodBoard cards.
 */
export function parseExternalMoodPaste(params: {
  plainText?: string;
  html?: string;
}): ParsedMoodPaste | null {
  const html = (params.html || '').trim();
  const plain = (params.plainText || '').trim();
  if (!html && !plain) return null;

  // 1. HTML Table (Excel / Google Sheets / Notion / Web)
  const htmlRows = html ? parseHtmlTable(html) : null;
  if (htmlRows) {
    return {
      kind: 'table',
      title: 'Tabela colada',
      content: formatTableAsMarkdown(htmlRows),
      tableData: htmlRows,
    };
  }

  // 2. Markdown Table
  const mdRows = plain ? parseMarkdownTable(plain) : null;
  if (mdRows) {
    return {
      kind: 'table',
      title: 'Tabela colada',
      content: formatTableAsMarkdown(mdRows),
      tableData: mdRows,
    };
  }

  // 3. TSV (Tab-Separated Values from spreadsheets)
  const tsvRows = plain ? parseTsvTable(plain) : null;
  if (tsvRows) {
    return {
      kind: 'table',
      title: 'Tabela colada',
      content: formatTableAsMarkdown(tsvRows),
      tableData: tsvRows,
    };
  }

  // 4. Checklist markdown (- [ ] item / - [x] item)
  const lines = plain.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const todoMatches = lines.map((l) => l.match(/^(?:[-*•]\s*)?\[(x|X|\s)\]\s+(.+)$/));
  if (lines.length >= 2 && todoMatches.every(Boolean)) {
    return {
      kind: 'todo',
      title: 'Lista colada',
      content: '',
      todos: todoMatches.map((m) => ({
        done: m![1].toLowerCase() === 'x',
        text: m![2].trim(),
      })),
    };
  }

  // 5. Structured external note (extract optional heading on first line)
  if (lines.length >= 2 && lines[0].length <= 64 && !lines[0].endsWith('.')) {
    const cleanTitle = lines[0].replace(/^#+\s*/, '').trim();
    const body = lines.slice(1).join('\n').trim();
    return {
      kind: 'note',
      title: cleanTitle || 'Nota colada',
      content: body,
    };
  }

  return {
    kind: 'note',
    title: 'Nota colada',
    content: plain,
  };
}
