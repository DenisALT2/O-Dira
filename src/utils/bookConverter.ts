import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export type TargetBookFormat = 'pdf' | 'epub';

export interface ConvertedBookResult {
  blob: Blob;
  format: TargetBookFormat;
  fileName: string;
  convertedFrom: string;
  totalUnits: number;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizePdfText(text: string): string {
  // StandardFonts.Helvetica supports WinAnsi (Latin-1 + basic punctuation); strip unsupported chars cleanly
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF]/g, ' ');
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|br|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripRtfToText(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\'[0-9a-fA-F]{2}/g, '')
    .replace(/\\[a-z]+-?\d*\s?/gi, '')
    .replace(/[{}]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractPlainTextFromFile(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (ext === 'docx') {
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const xml = await zip.file('word/document.xml')?.async('string');
      if (xml) {
        return xml
          .replace(/<\/w:p>/g, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      }
    } catch {
      // Fallback below
    }
  }
  const raw = await file.text();
  if (ext === 'html' || ext === 'htm' || ext === 'xml') return stripHtmlToText(raw);
  if (ext === 'rtf') return stripRtfToText(raw);
  return raw.trim();
}

function wrapLines(text: string, maxChars: number): string[] {
  const out: string[] = [];
  for (const paragraph of text.split('\n')) {
    const trimmed = paragraph.trimEnd();
    if (!trimmed) {
      out.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current += ' ' + word;
      } else {
        out.push(current);
        current = word;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

export async function buildPdfFromText(title: string, text: string): Promise<{ blob: Blob; pages: number }> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 52;
  const marginTop = 64;
  const marginBottom = 56;
  const fontSize = 11;
  const lineHeight = 16;

  const cleanText = sanitizePdfText(text || 'Documento vazio.');
  const lines = wrapLines(cleanText, 78);

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - marginTop;

  // Title header on first page
  page.drawText(sanitizePdfText(title || 'Livro convertido').slice(0, 65), {
    x: marginX,
    y,
    size: 16,
    font: boldFont,
    color: rgb(0.1, 0.12, 0.16),
  });
  y -= 28;

  for (const line of lines) {
    if (y < marginBottom) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - marginTop;
    }
    if (line) {
      page.drawText(line, {
        x: marginX,
        y,
        size: fontSize,
        font,
        color: rgb(0.14, 0.16, 0.2),
      });
    }
    y -= lineHeight;
  }

  const bytes = await pdfDoc.save();
  return {
    blob: new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
    pages: pdfDoc.getPageCount(),
  };
}

export async function buildEpubFromText(title: string, text: string): Promise<{ blob: Blob; chapters: number }> {
  const zip = new JSZip();
  const safeTitle = title.trim() || 'Livro convertido';
  const uid = `urn:uuid:tugura-${Date.now()}`;

  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  // Split into readable chapters (~3500 chars each or on markdown headings)
  const rawParagraphs = (text || '').split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const chapters: Array<{ title: string; paragraphs: string[] }> = [];
  let cur: { title: string; paragraphs: string[] } = { title: safeTitle, paragraphs: [] };
  let charCount = 0;

  for (const para of rawParagraphs) {
    const isHeading = /^#{1,3}\s+/.test(para.trim());
    if ((isHeading && cur.paragraphs.length > 0) || charCount > 4500) {
      chapters.push(cur);
      const headingTitle = isHeading
        ? para.trim().replace(/^#{1,3}\s+/, '')
        : `Capítulo ${chapters.length + 1}`;
      cur = { title: headingTitle, paragraphs: isHeading ? [] : [para.trim()] };
      charCount = isHeading ? 0 : para.length;
    } else {
      cur.paragraphs.push(para.trim());
      charCount += para.length;
    }
  }
  if (cur.paragraphs.length > 0 || chapters.length === 0) {
    chapters.push(cur);
  }

  const manifestItems: string[] = [];
  const spineItems: string[] = [];
  const navPoints: string[] = [];

  chapters.forEach((ch, idx) => {
    const fileId = `chap_${idx + 1}`;
    const fileName = `${fileId}.xhtml`;
    manifestItems.push(`<item id="${fileId}" href="${fileName}" media-type="application/xhtml+xml"/>`);
    spineItems.push(`<itemref idref="${fileId}"/>`);
    navPoints.push(
      `<navPoint id="nav_${idx + 1}" playOrder="${idx + 1}"><navLabel><text>${escapeXml(
        ch.title
      )}</text></navLabel><content src="${fileName}"/></navPoint>`
    );

    const bodyHtml = ch.paragraphs
      .map((p) => `<p>${escapeXml(p).replace(/\n/g, '<br/>')}</p>`)
      .join('\n');

    zip.file(
      `OEBPS/${fileName}`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="pt-BR">
<head><title>${escapeXml(ch.title)}</title></head>
<body>
  <h1>${escapeXml(ch.title)}</h1>
  ${bodyHtml || '<p></p>'}
</body>
</html>`
    );
  });

  zip.file(
    'OEBPS/toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head><meta name="dtb:uid" content="${uid}"/></head>
  <docTitle><text>${escapeXml(safeTitle)}</text></docTitle>
  <navMap>${navPoints.join('\n')}</navMap>
</ncx>`
  );

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${escapeXml(safeTitle)}</dc:title>
    <dc:language>pt-BR</dc:language>
    <dc:identifier id="BookId">${uid}</dc:identifier>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spineItems.join('\n    ')}
  </spine>
</package>`
  );

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
  return { blob, chapters: chapters.length };
}

export async function convertIncompatibleBookFile(
  file: File,
  targetFormat: TargetBookFormat = 'pdf'
): Promise<ConvertedBookResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'arquivo';
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'Livro';

  // If it's an image file, embed directly into a single-page PDF
  if (file.type.startsWith('image/') && targetFormat === 'pdf') {
    const pdfDoc = await PDFDocument.create();
    const bytes = await file.arrayBuffer();
    const embedded =
      file.type.includes('png') ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
    const page = pdfDoc.addPage([embedded.width, embedded.height]);
    page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
    const out = await pdfDoc.save();
    return {
      blob: new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' }),
      format: 'pdf',
      fileName: `${baseName}.pdf`,
      convertedFrom: ext.toUpperCase(),
      totalUnits: 1,
    };
  }

  const text = await extractPlainTextFromFile(file);
  if (targetFormat === 'epub') {
    const { blob, chapters } = await buildEpubFromText(baseName, text);
    return {
      blob,
      format: 'epub',
      fileName: `${baseName}.epub`,
      convertedFrom: ext.toUpperCase(),
      totalUnits: chapters,
    };
  }

  const { blob, pages } = await buildPdfFromText(baseName, text);
  return {
    blob,
    format: 'pdf',
    fileName: `${baseName}.pdf`,
    convertedFrom: ext.toUpperCase(),
    totalUnits: pages,
  };
}
